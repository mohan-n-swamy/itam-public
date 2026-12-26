.PHONY: start

start: .env node_modules/.deps
	node bin/itam-demo.mjs
	CI=1 npm test

.env:
	cp .env.example .env

node_modules/.deps: package.json package-lock.json
	CI=1 npm_config_cache=$(CURDIR)/.npm-cache npm_config_update_notifier=false npm install --no-audit --no-fund
	touch $@
