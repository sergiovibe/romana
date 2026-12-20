#!/bin/sh
# Зібрати, перевірити й опублікувати: sh tools/publish.sh "що змінилося"
set -e
export PYTHONIOENCODING=utf-8 GIT_TERMINAL_PROMPT=0
python tools/build_grammar.py
python tools/build_sentences.py
python tools/build_oral.py
python tools/build_examples.py
python tools/build_content.py
python tools/validate.py
npm test 2>&1 | grep -E '^(not ok|# (pass|fail))|^    not ok|error:' || true
npm test >/dev/null 2>&1
python tools/build_sw.py
[ -n "$1" ] || exit 0
git add -A -- . ':!.github'
git commit -q -m "$1" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git -c credential.helper= -c credential.helper='!gh auth git-credential' push -q origin main
git log --oneline -1
