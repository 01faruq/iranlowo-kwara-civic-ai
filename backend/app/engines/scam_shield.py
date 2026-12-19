import re
from datetime import date
from urllib.parse import ParseResult, urlparse

from app.schemas.scam import (
    LanguageCode,
    RuleSeverity,
    ScamCheckResponse,
    ScamRulesConfig,
    ScamVerdict,
    TriggeredRule,
)

_SCHEME_URL_RE = re.compile(r"https?://[^\s<>\"'\[\](){}]+", re.IGNORECASE)
_COMMON_TLDS: tuple[str, ...] = (
    "gov.ng",
    "blogspot.com",
    "wordpress.com",
    "ng",
    "com",
    "org",
    "net",
    "site",
    "xyz",
    "online",
    "top",
    "click",
    "buzz",
    "club",
    "icu",
    "tk",
    "ml",
    "ga",
    "cf",
    "info",
    "io",
    "me",
    "co",
)
_TRAILING_URL_PUNCT = ".,;:!?)'\"]"


def _overlaps_spans(start: int, end: int, spans: list[tuple[int, int]]) -> bool:
    return any(not (end <= s_start or start >= s_end) for s_start, s_end in spans)


def _clean_extracted_url(raw_url: str) -> str:
    return raw_url.rstrip(_TRAILING_URL_PUNCT)


def extract_urls(text: str, shorteners: list[str]) -> list[str]:
    """Extract scheme and schemeless URLs from text, preserving order and deduplicating."""
    extracted: list[str] = []
    seen: set[str] = set()
    spans: list[tuple[int, int]] = []

    def _add_candidate(raw: str, start: int, end: int) -> None:
        cleaned = _clean_extracted_url(raw)
        if not cleaned or cleaned in seen:
            spans.append((start, end))
            return
        seen.add(cleaned)
        extracted.append(cleaned)
        spans.append((start, end))

    for match in _SCHEME_URL_RE.finditer(text):
        _add_candidate(match.group(0), match.start(), match.end())

    escaped_shorteners = "|".join(re.escape(s.lower()) for s in shorteners if s)
    tld_group = "|".join(re.escape(t) for t in _COMMON_TLDS)
    schemeless_parts = [
        r"www\.[a-z0-9-]+(?:\.[a-z0-9-]+)+(?:/[^\s<>\"'\[\](){}]*)?",
        rf"[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:{tld_group})(?:/[^\s<>\"'\[\](){{}}]*)?(?=$|[\s.,;:!?)\}}\]'\"])",
    ]
    if escaped_shorteners:
        schemeless_parts.insert(
            0, rf"(?:{escaped_shorteners})(?:/[^\s<>\"'\[\](){{}}]*)?"
        )

    schemeless_re = re.compile(
        rf"(?<![@\w/])(?:{'|'.join(schemeless_parts)})",
        re.IGNORECASE,
    )

    for match in schemeless_re.finditer(text):
        if _overlaps_spans(match.start(), match.end(), spans):
            continue
        _add_candidate(match.group(0), match.start(), match.end())

    return extracted


def _parse_url(url: str) -> ParseResult:
    candidate = url if "://" in url else f"http://{url}"
    return urlparse(candidate)


def _normalize_host(parsed: ParseResult) -> str:
    return (parsed.hostname or "").rstrip(".").lower()


def _is_official_host(host: str, rules: ScamRulesConfig) -> bool:
    if not host:
        return False

    allowlist = {d.lower().rstrip(".") for d in rules.official_domains_allowlist}
    if host in allowlist or any(host.endswith(f".{domain}") for domain in allowlist):
        return True

    suffixes = tuple(s.lower() for s in rules.official_domain_suffixes)
    return any(host.endswith(suffix) and len(host) > len(suffix) for suffix in suffixes)


def _is_shortener_host(host: str, shorteners: list[str]) -> bool:
    if not host:
        return False
    for shortener in shorteners:
        norm = shortener.lower().rstrip(".")
        if host == norm or host.endswith(f".{norm}"):
            return True
    return False


def _is_lookalike_or_spoof(
    parsed: ParseResult, host: str, rules: ScamRulesConfig
) -> bool:
    """Detect domain spoofing (userinfo @, appended evil domains, or embedded query URLs)."""
    official_markers = tuple(d.lower().rstrip(".") for d in rules.official_domains_allowlist) + (
        "gov.ng",
    )
    username = (parsed.username or "").lower()
    path_and_query = f"{parsed.path}?{parsed.query}".lower()

    if any(marker in username for marker in official_markers):
        return True
    if any(marker in host for marker in official_markers):
        return True
    return any(marker in path_and_query for marker in official_markers)


def _contains_impersonation_keyword(text: str, host: str, keywords: list[str]) -> bool:
    text_lower = text.lower()
    for kw in keywords:
        kw_norm = kw.lower().strip()
        if not kw_norm:
            continue
        if kw_norm in host:
            return True
        if re.search(rf"\b{re.escape(kw_norm)}\b", text_lower) is not None:
            return True
    return False


def _build_safe_alternative_urls(
    text_lower: str,
    verdict: ScamVerdict,
    extracted_urls: list[str],
    rules: ScamRulesConfig,
) -> list[str]:
    if verdict == "VERIFIED_OFFICIAL" and extracted_urls:
        return [u if "://" in u else f"https://{u}" for u in extracted_urls]

    if "bursary" in text_lower or "scholarship" in text_lower:
        candidates = ["scholarship.kwarastate.gov.ng", "kwarastate.gov.ng"]
    elif "kwasrra" in text_lower or "resident id" in text_lower:
        candidates = ["kwasrra.ng", "kwarastate.gov.ng"]
    elif "ng-cares" in text_lower or "ngcares" in text_lower:
        candidates = ["kwaracaresformsme.com", "kwarastate.gov.ng"]
    else:
        candidates = ["kwassip.kwarastate.gov.ng", "kwaracaresformsme.com"]

    allowlist = {d.lower() for d in rules.official_domains_allowlist}
    return [f"https://{host}" for host in candidates if host in allowlist] or [
        "https://kwarastate.gov.ng"
    ]


def analyze_scam_message(
    message_text: str,
    rules: ScamRulesConfig,
    language: LanguageCode = "en",
    as_of_date: date | None = None,
) -> ScamCheckResponse:
    """Deterministically analyze a civic message or URL for fraud and domain spoofing."""
    normalized_text = " ".join(message_text.split())
    text_lower = normalized_text.lower()
    effective_date = as_of_date or max(date.today(), rules.last_updated)

    triggered: list[TriggeredRule] = []
    triggered_codes: set[str] = set()
    raw_score = 0

    def _add_rule(code: str, severity: RuleSeverity, weight: int, detail: str) -> None:
        nonlocal raw_score
        if code in triggered_codes:
            return
        triggered_codes.add(code)
        triggered.append(TriggeredRule(code=code, severity=severity, detail=detail))
        raw_score += weight

    # 1. Deterministic regex fraud signature rules
    for rule in rules.rules:
        if any(
            re.search(pattern, normalized_text, re.IGNORECASE) is not None
            for pattern in rule.patterns
        ):
            _add_rule(rule.code, rule.severity, rule.weight, rule.detail)

    # 2. Closed-program claim contradiction (e.g., Kwara Bursary closed Nov 16, 2026)
    for claim in rules.closed_program_claims:
        if effective_date <= claim.closed_date:
            continue
        has_program_keyword = any(
            re.search(rf"\b{re.escape(kw.lower())}\b", text_lower) is not None
            for kw in claim.keywords
        )
        has_open_claim = any(
            re.search(rf"\b{re.escape(pat.lower())}\b", text_lower) is not None
            for pat in claim.open_claim_patterns
        )
        if has_program_keyword and has_open_claim:
            human_date = claim.closed_date.strftime("%B %-d, %Y")
            iso_date = claim.closed_date.isoformat()
            _add_rule(
                "CONFLICTS_WITH_CLOSED_STATUS",
                "HIGH",
                45,
                (
                    f"Claims {claim.program_id} is still open, contradicting its verified "
                    f"closure date of {human_date} ({iso_date})."
                ),
            )

    # 3. Deterministic URL & hostname verification via urllib.parse.urlparse
    extracted_urls = extract_urls(normalized_text, rules.url_shorteners)
    all_urls_official = bool(extracted_urls)
    non_url_scam_triggered = bool(triggered)
    impersonates_gov_in_text = _contains_impersonation_keyword(
        normalized_text, "", rules.government_impersonation_keywords
    )

    for url in extracted_urls:
        parsed = _parse_url(url)
        host = _normalize_host(parsed)

        if _is_official_host(host, rules):
            continue

        all_urls_official = False

        if _is_shortener_host(host, rules.url_shorteners):
            _add_rule(
                "URL_SHORTENER",
                "HIGH",
                30,
                f"Uses link shortener '{host}' to hide the real destination website.",
            )
            continue

        if _is_lookalike_or_spoof(parsed, host, rules):
            _add_rule(
                "LOOKALIKE_DOMAIN",
                "HIGH",
                45,
                (
                    f"URL '{url}' attempts to spoof an official Kwara State or .gov.ng "
                    f"domain while routing to '{host}'."
                ),
            )
            _add_rule(
                "UNOFFICIAL_DOMAIN",
                "HIGH",
                30,
                f"'{host}' is not an official .gov.ng or verified Kwara State portal.",
            )
            continue

        has_high_risk_tld = any(host.endswith(tld.lower()) for tld in rules.high_risk_tlds)
        impersonates_gov = impersonates_gov_in_text or _contains_impersonation_keyword(
            "", host, rules.government_impersonation_keywords
        )

        if has_high_risk_tld or impersonates_gov:
            _add_rule(
                "UNOFFICIAL_DOMAIN",
                "HIGH",
                30,
                f"'{host}' is not an official .gov.ng or verified Kwara State portal.",
            )
        elif non_url_scam_triggered:
            _add_rule(
                "UNOFFICIAL_DOMAIN",
                "MEDIUM",
                15,
                f"'{host}' is not an official .gov.ng or verified Kwara State portal.",
            )

        if has_high_risk_tld:
            _add_rule(
                "HIGH_RISK_TLD",
                "MEDIUM",
                20,
                f"Domain '{host}' uses a high-risk disposable/unofficial TLD.",
            )

    risk_score = min(100, raw_score)

    if risk_score >= rules.scoring_thresholds.scam_high_risk_min_score:
        verdict: ScamVerdict = "SCAM_HIGH_RISK"
    elif risk_score >= rules.scoring_thresholds.suspicious_min_score:
        verdict = "SUSPICIOUS"
    elif extracted_urls and all_urls_official and not triggered:
        verdict = "VERIFIED_OFFICIAL"
    else:
        verdict = "UNVERIFIED_PROCEED_WITH_CAUTION"

    warning_bundle = rules.localized_warnings[verdict]
    localized_warning: str = getattr(warning_bundle, language)
    safe_urls = _build_safe_alternative_urls(text_lower, verdict, extracted_urls, rules)

    return ScamCheckResponse(
        verdict=verdict,
        risk_score=risk_score,
        extracted_urls=extracted_urls,
        triggered_rules=triggered,
        localized_warning=localized_warning,
        safe_alternative_urls=safe_urls,
        audio_url=None,
        english_gloss=warning_bundle.en,
    )
