#!/usr/bin/env bash
# claude plugin eval용 준비: 공개 저장소를 작업 폴더에 받고, 실수로 푸시하지 못하게 push 주소를 막는다.
set -eu
tmp=$(mktemp -d)
git clone --quiet https://github.com/jsg1504/books.git "$tmp/books"
cp -R "$tmp/books/." .
git remote set-url --push origin no-push-in-evals
