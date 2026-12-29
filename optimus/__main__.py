import argparse
import json
import os
import sys
from pathlib import Path
from .core import Assistant
from .chat_input import route_input
from .store import Store

HELP = """Offline commands
  task Revise Python loops              list tasks / finish 1
  remember timezone = IST               recall timezone
  note Lists are mutable                find notes mutable
  expense 45 tea                        total expenses
  draft Dear Professor, ...             list drafts
  prepare my week / show week           audit / undo
  dry task Practice slicing             exit
Chain commands with a space on each side of &&. Normal questions go to the local LLM. Use plan: for an explicit model plan. Type personal text interactively."""
def default_home():
    return Path(os.getenv("LOCALAPPDATA", str(Path.home()))) / "OptimusBrain"

def main():
    p = argparse.ArgumentParser(description="OPTIMUS local private assistant")
    p.add_argument("--home", type=Path, default=default_home())
    p.add_argument("--command", help="One command. Prefer interactive mode for private text.")
    args = p.parse_args()
    store = Store(args.home)
    agent = Assistant(store)
    def confirm(plan):
        if not sys.stdin.isatty():
            return False
        print(json.dumps(plan, ensure_ascii=False, indent=2))
        return input("Execute this exact plan? [y/N] ").strip().lower() == "y"
    try:
        if args.command is None:
            print("OPTIMUS ready. Type help for commands.")
        while True:
            cmd = args.command if args.command is not None else input("optimus> ")
            if cmd.strip().lower() in {"quit", "exit"}:
                return 0
            if cmd.strip().lower() == "help":
                ok, result = True, HELP
            else:
                dry = cmd.lower().startswith("dry ")
                ok, result = agent.run(cmd[4:] if dry else route_input(cmd), dry=dry, approve=confirm)
            print(result)
            if args.command is not None:
                return 0 if ok else 2
    except (KeyboardInterrupt, EOFError):
        return 0
    finally:
        store.close()

if __name__ == "__main__":
    sys.exit(main())
