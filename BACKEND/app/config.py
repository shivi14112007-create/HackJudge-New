import os
from dotenv import load_dotenv

# Without this, everything below silently falls back to "" / defaults --
# os.getenv() only sees variables already in the process environment, and
# nothing else in this app ever reads the .env file otherwise. This must
# run before any os.getenv() call below.
load_dotenv()


class Settings:
    # --- AI provider for scoring ---
    # Groq is FREE (no credit card) — get a key in ~30 seconds at
    # https://console.groq.com/keys — this is the default provider.
    # If you'd rather use Claude (paid), set AI_PROVIDER=anthropic and
    # ANTHROPIC_API_KEY instead.
    AI_PROVIDER: str = os.getenv("AI_PROVIDER", "groq")  # "groq" or "anthropic"

    GROQ_API_KEY: str = os.getenv("GROQ_API_KEY", "")
    GROQ_MODEL: str = os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile")

    ANTHROPIC_API_KEY: str = os.getenv("ANTHROPIC_API_KEY", "")
    AI_MODEL: str = os.getenv("AI_MODEL", "claude-sonnet-4-5")

    # Above this Jaccard-similarity threshold, two project descriptions
    # get auto-flagged as possible plagiarism.
    PLAGIARISM_THRESHOLD: float = float(os.getenv("PLAGIARISM_THRESHOLD", "0.55"))

    # Default organizer login seeded for demo purposes.
    DEMO_ORGANIZER_EMAIL: str = os.getenv("DEMO_ORGANIZER_EMAIL", "demo@hackjudge.dev")
    DEMO_ORGANIZER_PASSWORD: str = os.getenv("DEMO_ORGANIZER_PASSWORD", "demo1234")

    SECRET_KEY: str = os.getenv("SECRET_KEY", "change-this-in-production")

    # --- GitHub repo verification (optional) ---
    # Unauthenticated GitHub API calls are capped at 60/hour, which a
    # dozen submissions near a deadline can burn through fast. A token
    # (no special scopes needed, just a classic PAT with no boxes
    # checked works fine for public-repo reads) bumps that to 5000/hour.
    # Get one at https://github.com/settings/tokens
    GITHUB_TOKEN: str = os.getenv("GITHUB_TOKEN", "")


settings = Settings()