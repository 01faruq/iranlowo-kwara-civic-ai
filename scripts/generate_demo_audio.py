"""Batch-generate all Iranlowo Stage Demo audio clips via YarnGPT.

Generates 22 MP3 clips under frontend/public/audio/:
  - yoruba/01_welcome_yo.mp3 .. 09_pack_ready_yo.mp3 (Iranlowo assistant, "adaora")
  - yoruba/mama_01_request_yo.mp3 .. mama_04_goal_yo.mp3 (Mama Bilikis citizen, "mary")
  - english/ibrahim_01_bursary_closed_en.mp3 .. ibrahim_04_pack_waitlist_en.mp3 ("adaora")
  - pidgin/sola_01_ask_docs_pcm.mp3 .. sola_03_pack_ready_pcm.mp3 ("adaora")
  - english/amina_01_online_rule_trap_en.mp3, english/abstain_01_unverified_en.mp3 ("adaora")

Reads YARNGPT_API_KEY (and optional YARNGPT_VOICE_ID) from repo-root .env without
printing or committing keys. Existing non-empty clips are skipped unless --force is passed.

Usage:
    backend/.venv/bin/python scripts/generate_demo_audio.py
    backend/.venv/bin/python scripts/generate_demo_audio.py --force
"""

from __future__ import annotations

import argparse
import os
import sys
import unicodedata
import uuid
from dataclasses import dataclass
from pathlib import Path

import httpx

REPO_ROOT = Path(__file__).resolve().parents[1]
ENV_PATH = REPO_ROOT / ".env"
AUDIO_ROOT = REPO_ROOT / "frontend" / "public" / "audio"
YARNGPT_STREAMING_URL = "https://api.yarngpt.ai/api/v1/streaming/conversation"


@dataclass(frozen=True)
class ClipSpec:
    rel_path: str
    voice: str
    text: str


DEMO_CLIPS: list[ClipSpec] = [
    # --- Act 1–4: Iranlowo Assistant (Yorùbá, "adaora") ---
    ClipSpec(
        "yoruba/01_welcome_yo.mp3",
        "adaora",
        "Ẹ káàsán mà! Ẹ káàbọ̀ sí Ìrànlọ́wọ́! Sọ iṣẹ́ yín tàbí ohun tí ẹ fẹ́ — màá fi òfin ìjọba Kwara ṣàyẹ̀wò fún yín.",
    ),
    ClipSpec(
        "yoruba/02_ask_shop_years_yo.mp3",
        "adaora",
        "Ẹ kú iṣẹ́ mà! Inú mi dùn láti ràn yín lọ́wọ́. Kí n tó ṣàyẹ̀wò òfin ìjọba Kwara, ẹ jọ̀wọ́ ẹ sọ fún mi: ṣé ẹ ní ṣọ́ọ̀bù tàbí ibi ìtajà gidi ní Ọjà Ọba, àti pé ọdún mélòó ni ẹ ti ń ṣe iṣẹ́ yìí?",
    ),
    ClipSpec(
        "yoruba/03_ask_docs_yo.mp3",
        "adaora",
        "Ó dára púpọ̀ mà! Níní ṣọ́ọ̀bù gidi fún ọdún mẹ́rin ṣe pàtàkì gan-an fún ìrànlọ́wọ́ Kwara. Ìbéèrè kan ṣoṣo sí i: àwọn ìwé wo ni ẹ ní lọ́wọ́ báyìí — ṣé ẹ ní NIN, BVN, CAC, tàbí káàdì ìpínlẹ̀ Kwara (KWASRRA)?",
    ),
    ClipSpec(
        "yoruba/04_match_coaching_yo.mp3",
        "adaora",
        "Ẹ ṣé púpọ̀ mà! Mo ti ṣàyẹ̀wò òfin ìjọba Kwara báyìí. Àwọn àǹfààní méjì ló bá iṣẹ́ yín mu: Àkọ́kọ́, ẹ yẹ fún KWASSIP Petty Trader Money. Èkejì, ìpínlẹ̀ Kwara ṣẹ̀ṣẹ̀ gba àṣẹ fún NG-CARES 2.0 — kò tíì ṣí fún ìforúkọsílẹ̀ síbẹ̀, ṣùgbọ́n ẹ ti lè múra sílẹ̀ nítorí ṣọ́ọ̀bù yín ti pé ọdún mẹ́rin. Ọ̀fẹ́ ni gbogbo rẹ̀, ₦0! Mo tún rí i pé ẹ ò tíì ní KWASRRA — màá fi ibi tí ẹ ti lè ṣe é lọ́fẹ̀ẹ́ kún àpò yín. Kí ni ẹ fẹ́ ká ṣe tẹ̀lé e?",
    ),
    ClipSpec(
        "yoruba/05_scam_danger_yo.mp3",
        "adaora",
        "Ewu ni mà! Ẹ má san owó kankan rárá! Àyẹ̀wò mi fihàn pé línkì yìí jẹ́ jìbìtì! Ìjọba Kwara kì í gba ₦2,500 tàbí owó fọ́ọ̀mù kankan, bẹ́ẹ̀ ni NG-CARES 2.0 kò tíì ṣí lórí ayélujára. Ẹ yọ ọ́ kúrò, ẹ sì má ṣe fi BVN tàbí PIN yín ránṣẹ́ sí ẹnikẹ́ni!",
    ),
    ClipSpec(
        "yoruba/06_doc_blurry_yo.mp3",
        "adaora",
        "Ẹ jọ̀wọ́ mà, àwòrán yìí kò ṣe kedere díẹ̀ nítorí òjìji. Ẹ lọ síbi ìmọ́lẹ̀ níta, kí ẹ sì tún un yà kí gbogbo igun rẹ̀ hàn dáadáa.",
    ),
    ClipSpec(
        "yoruba/07_doc_clear_yo.mp3",
        "adaora",
        "Ó dára gan-an! Àwòrán yìí mọ́ gaara. A sì ti pa á rẹ́ kúrò nínú ẹ̀rọ lẹ́sẹ̀kẹsẹ̀ láti dáàbò bo àṣírí yín.",
    ),
    ClipSpec(
        "yoruba/08_ask_goal_yo.mp3",
        "adaora",
        "Ìbéèrè ìkẹyìn mà kí n tó kọ ìwé ìbéèrè yín sí èdè Gẹ̀ẹ́sì: bí ìjọba bá fún yín ní owó ìrànlọ́wọ́ yìí, kí ni ẹ óò fi ṣe lórí iṣẹ́ yín?",
    ),
    ClipSpec(
        "yoruba/09_pack_ready_yo.mp3",
        "adaora",
        "Àpò ìbéèrè yín — My Pack — ti ṣetán báyìí mà! Mo ti tú ìtàn iṣẹ́ yín sí èdè Gẹ̀ẹ́sì tó mọ́ gaara, mo fi línkì ìjọba gidi (₦0) sí i, mo sì ṣe àkọsílẹ̀ àwọn ìwé yín. Ẹ lè fi hàn ọmọ yín tàbí kí ẹ tẹ̀ ẹ́ jáde kí ẹ lè forúkọsílẹ̀ láìsí àṣìṣe kankan.",
    ),
    # --- Use Case 1: Mama Bilikis Citizen Roleplay Voice (Yorùbá, "mary") ---
    ClipSpec(
        "yoruba/mama_01_request_yo.mp3",
        "mary",
        "Ẹ káàsán o. Mo ń ta ata àti oúnjẹ ní Ọjà Ọba ní Ìlọrin. Àwọn aládùúgbò mi ń sọ pé ìjọba Kwara ń pín owó ìrànlọ́wọ́, mo fẹ́ mọ̀ bóyá mo yẹ fún un.",
    ),
    ClipSpec(
        "yoruba/mama_02_shop_years_yo.mp3",
        "mary",
        "Bẹ́ẹ̀ ni, mo ní ṣọ́ọ̀bù ti ara mi níbẹ̀. Ó ti tó ọdún mẹ́rin báyìí tí mo ti ń tà níbẹ̀.",
    ),
    ClipSpec(
        "yoruba/mama_03_docs_yo.mp3",
        "mary",
        "Mo ní NIN àti BVN mi, ṣùgbọ́n mi ò tíì ṣe CAC tàbí KWASRRA.",
    ),
    ClipSpec(
        "yoruba/mama_04_goal_yo.mp3",
        "mary",
        "Màá fi ra àpò ata, epo pupa, àti ẹ̀gúsí sí i ní ṣọ́ọ̀bù mi, kí n sì tún lè gba ọmọ iṣẹ́ kan sí i.",
    ),
    # --- Use Case 2: Ibrahim Bursary Student (English, "adaora") ---
    ClipSpec(
        "english/ibrahim_01_bursary_closed_en.mp3",
        "adaora",
        "I checked Kwara State's official rules for you. The 2025/2026 Kwara State Bursary closed on November 16, 2026, so do not pay anyone claiming it is still open today. All official applications are zero naira free! Get your free KWASRRA Resident ID ready now ahead of the next cycle.",
    ),
    ClipSpec(
        "english/ibrahim_02_scam_bursary_en.mp3",
        "adaora",
        "Warning! This link is a high-risk scam. It uses a hidden bit.ly shortener, fake midnight urgency, and falsely claims the closed Kwara Bursary is still open. Delete it immediately and check only scholarship.kwarastate.gov.ng.",
    ),
    ClipSpec(
        "english/ibrahim_03_doc_mismatch_en.mp3",
        "adaora",
        "Hold on! Both photos are clear, but my cross-document check caught a surname mismatch: your Admission Letter reads Ibrahim Adewale Musa, while your Student ID reads Musa Ibrahim Balogun. Fix this name alignment before the next bursary cycle opens.",
    ),
    ClipSpec(
        "english/ibrahim_04_pack_waitlist_en.mp3",
        "adaora",
        "Your Bursary Waitlist Readiness Pack is ready! It lists your free KWASRRA registration step, reminds you to align your surname across both documents, and includes only official zero-naira Kwara Scholarship Board links.",
    ),
    # --- Use Case 3: Sola Mandate Market Tailor (Pidgin, "adaora") ---
    ClipSpec(
        "pidgin/sola_01_ask_docs_pcm.mp3",
        "adaora",
        "Well done o! Having your own tailoring workshop at Mandate Market for four years is strong for Kwara support. Just one quick question: which papers you get right now — NIN, bank account, CAC, or your Kwara Resident ID KWASRRA?",
    ),
    ClipSpec(
        "pidgin/sola_02_match_coaching_pcm.mp3",
        "adaora",
        "Correct! I don check Kwara official rules for your tailoring work. You qualify for KWASSIP Petty Trader Support, KWASSIP Kwapreneur Artisan Grant, and you fit prepare now for NG-CARES 2.0. Everything na zero naira free! Iranlowo go help you write your English business summary now.",
    ),
    ClipSpec(
        "pidgin/sola_03_pack_ready_pcm.mp3",
        "adaora",
        "Your Mandate Market Tailor Pack don ready! I don turn your Pidgin story into clean formal English for KWASSIP Kwapreneur and NG-CARES 2.0, with only verified zero-naira government portals.",
    ),
    # --- Use Case 4: Online-Only Rule Exclusion & Out-of-Scope Abstention (English, "adaora") ---
    ClipSpec(
        "english/amina_01_online_rule_trap_en.mp3",
        "adaora",
        "Thank you for sharing honestly! Under Kwara's official NG-CARES 2.0 rules, online-only businesses without a physical shop are strictly excluded, even with CAC registration. However, you still qualify to apply for KWASSIP Kwapreneur Artisan Grant using a written business summary, and registration is zero naira free!",
    ),
    ClipSpec(
        "english/abstain_01_unverified_en.mp3",
        "adaora",
        "I checked the verified Kwara State registry and found no official program matching a one-million-naira instant zero-ID loan. Please be careful of scams — genuine Kwara grants are zero naira free and announced only on kwarastate.gov.ng and kwassip.kwarastate.gov.ng.",
    ),
]

# --- Persistent Yorùbá Intake & Edge-Case Prompt Pack (YarnGPT "adaora") ---
YORUBA_PROMPT_CLIPS: list[ClipSpec] = [
    ClipSpec(
        "yoruba/prompts/ask_occupation_yo.mp3",
        "adaora",
        "Ẹ kú iṣẹ́ mà! Iṣẹ́ wo ni ẹ ń ṣe ní Ìpínlẹ̀ Kwara — oníṣòwò, oníṣẹ́-ọwọ́, àgbẹ̀, tàbí akẹ́kọ̀ọ́?",
    ),
    ClipSpec(
        "yoruba/prompts/ask_location_yo.mp3",
        "adaora",
        "Ẹ ṣé mà! Ní ìjọba ìbílẹ̀ (LGA) wo ní Ìpínlẹ̀ Kwara ni ẹ ti ń gbé tàbí ṣe iṣẹ́?",
    ),
    ClipSpec(
        "yoruba/prompts/ask_shop_years_generic_yo.mp3",
        "adaora",
        "Ẹ kú iṣẹ́ mà! Inú mi dùn láti ràn yín lọ́wọ́. Kí n tó ṣàyẹ̀wò òfin ìjọba Kwara, ẹ jọ̀wọ́ ẹ sọ fún mi: ṣé ẹ ní ṣọ́ọ̀bù tàbí ibi ìtajà gidi, àti pé ọdún mélòó ni ẹ ti ń ṣe iṣẹ́ yìí?",
    ),
    ClipSpec(
        "yoruba/prompts/ask_physical_shop_yo.mp3",
        "adaora",
        "Ẹ jọ̀wọ́ mà, ṣé ẹ ní ṣọ́ọ̀bù tàbí ibi ìtajà gidi tí ènìyàn lè rí ní ojúkòró?",
    ),
    ClipSpec(
        "yoruba/prompts/ask_years_operating_yo.mp3",
        "adaora",
        "Ẹ jọ̀wọ́ mà, ọdún mélòó ni ẹ ti ń ṣe iṣẹ́ tàbí òwò yìí?",
    ),
    ClipSpec(
        "yoruba/prompts/ask_docs_generic_yo.mp3",
        "adaora",
        "Ó dára púpọ̀ mà! Níní ṣọ́ọ̀bù gidi ṣe pàtàkì gan-an fún ìrànlọ́wọ́ Kwara. Ìbéèrè kan ṣoṣo sí i: àwọn ìwé wo ni ẹ ní lọ́wọ́ báyìí — ṣé ẹ ní NIN, BVN, CAC, tàbí káàdì ìpínlẹ̀ Kwara (KWASRRA)?",
    ),
    ClipSpec(
        "yoruba/prompts/ask_nin_yo.mp3",
        "adaora",
        "Ṣé ẹ ní káàdì ìdánimọ̀ orílẹ̀-èdè (NIN)?",
    ),
    ClipSpec(
        "yoruba/prompts/ask_bank_account_yo.mp3",
        "adaora",
        "Ṣé ẹ ní àkáǹtì báǹkì ti ara yín tó ń ṣiṣẹ́?",
    ),
    ClipSpec(
        "yoruba/prompts/ask_kwasrra_yo.mp3",
        "adaora",
        "Ẹ ṣé mà! Ṣé ẹ ti ní káàdì ìforúkọsílẹ̀ olùgbé Ìpínlẹ̀ Kwara (KWASRRA ID)?",
    ),
    ClipSpec(
        "yoruba/prompts/ask_indigene_yo.mp3",
        "adaora",
        "Ṣé ọmọ bíbí Ìpínlẹ̀ Kwara (Kwara State indigene) ni yín?",
    ),
    ClipSpec(
        "yoruba/prompts/ask_tertiary_yo.mp3",
        "adaora",
        "Ṣé akẹ́kọ̀ọ́ ilé-ẹ̀kọ́ gíga ni yín lọ́wọ́lọ́wọ́ pẹ̀lú ìwé àṣẹ ìwọlé?",
    ),
    ClipSpec(
        "yoruba/prompts/ask_gov_school_yo.mp3",
        "adaora",
        "Ṣé ilé-ẹ̀kọ́ gíga ìjọba àpapọ̀ tàbí ìpínlẹ̀ ni ilé-ìwé yín?",
    ),
    ClipSpec(
        "yoruba/prompts/edge_out_of_context_yo.mp3",
        "adaora",
        "Ẹ má bínú mà! Ìrànlọ́wọ́ ń ṣàyẹ̀wò ètò ìrànlọ́wọ́ ìjọba Kwara (₦0 ọ̀fẹ́) àti líǹkì jìbìtì nìkan. Ẹ kú iṣẹ́ mà! Iṣẹ́ wo ni ẹ ń ṣe ní Ìpínlẹ̀ Kwara — oníṣòwò, oníṣẹ́-ọwọ́, àgbẹ̀, tàbí akẹ́kọ̀ọ́?",
    ),
    ClipSpec(
        "yoruba/prompts/edge_unclear_audio_yo.mp3",
        "adaora",
        "Ẹ má bínú mà, mi ò gbọ́ ohùn yín dáadáa. Ẹ jọ̀wọ́ ẹ tẹ̀ ẹ́ tàbí kí ẹ dì í mú, kí ẹ sì sọ̀rọ̀ ní ṣókí nítòsí máìkì.",
    ),
    ClipSpec(
        "yoruba/prompts/edge_scam_redirect_yo.mp3",
        "adaora",
        "Ẹ ṣọ́ra mà! Gbogbo ìrànlọ́wọ́ ìjọba Kwara jẹ́ ₦0 ọ̀fẹ́ — ẹ má san owó kankan rárá! Ẹ jọ̀wọ́ ẹ ṣàyẹ̀wò líǹkì tàbí ìfiránṣẹ́ yìí nínú Scam Shield.",
    ),
]


def load_dotenv_file(path: Path) -> dict[str, str]:
    values: dict[str, str] = {}
    if not path.is_file():
        return values
    for raw_line in path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        cleaned_key = key.strip()
        cleaned_val = value.strip().strip('"').strip("'")
        if cleaned_key:
            values[cleaned_key] = cleaned_val
    return values


def _synthesize_one(client: httpx.Client, api_key: str, text: str, voice: str) -> httpx.Response:
    payload = {
        "text": unicodedata.normalize("NFC", text),
        "output_format": "mp3",
        "voice": voice,
    }
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Idempotency-Key": str(uuid.uuid4()),
        "Content-Type": "application/json",
    }
    return client.post(YARNGPT_STREAMING_URL, headers=headers, json=payload)


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Generate Stage Demo & persistent Yorùbá prompt MP3 clips via YarnGPT."
    )
    parser.add_argument(
        "--force",
        action="store_true",
        help="Regenerate clips even if non-empty files already exist.",
    )
    parser.add_argument(
        "--prompts",
        action="store_true",
        help="Generate only the 15 persistent Yorùbá intake & edge-case prompt clips.",
    )
    parser.add_argument(
        "--all",
        action="store_true",
        help="Generate both demo clips and persistent Yorùbá prompt clips.",
    )
    args = parser.parse_args()

    if args.prompts:
        selected_clips = YORUBA_PROMPT_CLIPS
    elif args.all:
        selected_clips = DEMO_CLIPS + YORUBA_PROMPT_CLIPS
    else:
        selected_clips = DEMO_CLIPS

    dotenv = load_dotenv_file(ENV_PATH)
    api_key = (os.environ.get("YARNGPT_API_KEY") or dotenv.get("YARNGPT_API_KEY") or "").strip()
    default_voice = (
        os.environ.get("YARNGPT_VOICE_ID") or dotenv.get("YARNGPT_VOICE_ID") or "adaora"
    ).strip() or "adaora"

    if not api_key:
        print("ERROR: YARNGPT_API_KEY is not set in environment or repo-root .env.", file=sys.stderr)
        return 1

    ok_count = 0
    failed_count = 0
    stop_on_402 = False

    with httpx.Client(timeout=35.0) as client:
        for clip in selected_clips:
            target = AUDIO_ROOT / clip.rel_path
            target.parent.mkdir(parents=True, exist_ok=True)
            if target.is_file() and target.stat().st_size > 0 and not args.force:
                print(f"SKIP: {clip.rel_path} already exists ({target.stat().st_size} bytes)")
                ok_count += 1
                continue

            if stop_on_402:
                print(f"FAIL: {clip.rel_path} skipped due to earlier HTTP 402.", file=sys.stderr)
                failed_count += 1
                continue

            chosen_voice = clip.voice or default_voice
            try:
                response = _synthesize_one(client, api_key, clip.text, chosen_voice)
                if response.status_code in (404, 422) and chosen_voice != "adaora":
                    print(
                        f"WARN: voice={chosen_voice!r} returned HTTP {response.status_code} "
                        f"for {clip.rel_path}; retrying with 'adaora'.",
                        file=sys.stderr,
                    )
                    chosen_voice = "adaora"
                    response = _synthesize_one(client, api_key, clip.text, chosen_voice)
            except Exception as exc:
                print(
                    f"FAIL: {clip.rel_path} network error: {type(exc).__name__}: {exc}",
                    file=sys.stderr,
                )
                failed_count += 1
                continue

            content_type = response.headers.get("content-type", "").lower()
            if response.status_code == 402:
                print(
                    f"FAIL: {clip.rel_path} HTTP 402 Payment Required — YarnGPT credits exhausted.",
                    file=sys.stderr,
                )
                stop_on_402 = True
                failed_count += 1
                continue
            if (
                response.status_code == 200
                and response.content
                and "application/json" not in content_type
            ):
                target.write_bytes(response.content)
                print(
                    f"OK: {clip.rel_path} (voice={chosen_voice}, {len(response.content)} bytes)"
                )
                ok_count += 1
            else:
                snippet = response.text[:240].replace("\n", " ")
                print(
                    f"FAIL: {clip.rel_path} HTTP {response.status_code} "
                    f"content-type={content_type!r} body={snippet!r}",
                    file=sys.stderr,
                )
                failed_count += 1

    print(f"Summary: {ok_count}/{len(selected_clips)} clips ready, {failed_count} failed.")
    return 0 if failed_count == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
