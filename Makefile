# The Aegis console. See README.md.
#
#   make install   the exact packages in package-lock.json
#   make dev       the console on http://localhost:3000, reloading as you edit
#   make start     the console as it runs in production, on this machine
#   make check     what every pull request is checked for, except the browser tests
#   make e2e       the browser tests, against the Keycloak that `make up` in aegis-deploy started
#   make image     the console as a container image
DEPLOY ?= ../aegis-deploy
IMAGE  ?= aegis-web:local

.PHONY: install dev build start lint test audit check e2e image e2e-image

# The key that seals the session cookie is made here, once, and kept in a file Git ignores.
.env.local:
	@umask 077 && printf 'SESSION_SECRET=%s\n' "$$(openssl rand -hex 32)" > $@
	@echo "Created $@ with a new session key."

install:
	npm ci

dev: .env.local
	npm run dev

build:
	npm run build

start: .env.local build
	@set -a && . ./.env.local && set +a && HOSTNAME=127.0.0.1 npm start

lint:
	npm run lint
	npm run typecheck

test:  ## needs no Keycloak
	npm test

audit:  ## known vulnerabilities in the packages the console ships with
	npm audit --omit=dev

check: lint test audit build

# Every run gets a new admin, created by the users script in aegis-deploy exactly as a real first admin would be.
e2e: build
	@admin="e2e-admin-$$(date +%s)@example.com"; file="$$(mktemp)"; \
	printf 'email,first_name,last_name,group\n%s,Asha,Rao,admin\n' "$$admin" > "$$file"; \
	$(MAKE) --no-print-directory -C $(DEPLOY) users USERS="$$file" && E2E_ADMIN="$$admin" npm run e2e; \
	status=$$?; rm -f "$$file"; exit $$status

image:
	docker build --tag $(IMAGE) .

# The same browser tests against the container image, started the way a cluster starts it: with read-only files.
# It shares this machine's network to reach Keycloak on localhost, which Docker allows on Linux. CI runs this one.
e2e-image: image
	E2E_SERVER="docker run --rm --network host --read-only --env SESSION_SECRET --env HOSTNAME --env AGENTS_URL --env CLIO_URL $(IMAGE)" $(MAKE) e2e
