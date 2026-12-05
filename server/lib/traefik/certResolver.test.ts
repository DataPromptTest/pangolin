import { afterEach, describe, it } from "node:test";
import assert from "node:assert/strict";
// Load the logger before the config module: importing config first makes the
// config <-> logger import cycle read an undefined config in logger.ts.
import "@server/logger";
import config from "@server/lib/config";
import { buildSiteResourceTls, buildWildcardTls } from "./certResolver";

const traefikConfig = config.getRawConfig().traefik;
const originalPreferWildcard = traefikConfig.prefer_wildcard_cert;

describe("buildSiteResourceTls", () => {
    afterEach(() => {
        traefikConfig.prefer_wildcard_cert = originalPreferWildcard;
    });

    it("uses the domain's cert resolver and a wildcard of the parent for a subdomain", () => {
        traefikConfig.prefer_wildcard_cert = false;

        const tls = buildSiteResourceTls({
            fullDomain: "app.int.example.com",
            domain: {
                baseDomain: "int.example.com",
                certResolver: "domain-resolver",
                preferWildcardCert: true
            }
        });

        assert.equal(tls.certResolver, "domain-resolver");
        assert.deepEqual(tls.domains, [{ main: "*.int.example.com" }]);
    });

    it("gives a host name on the domain's own base name its own cert, never a wildcard of the parent", () => {
        // Global prefer_wildcard_cert is on and the domain sets neither value.
        traefikConfig.prefer_wildcard_cert = true;

        const tls = buildSiteResourceTls({
            fullDomain: "int.example.com",
            domain: {
                baseDomain: "int.example.com",
                certResolver: null,
                preferWildcardCert: null
            }
        });

        assert.deepEqual(tls.domains, [{ main: "int.example.com" }]);
        assert.deepEqual(
            tls,
            buildWildcardTls({
                fullDomain: "int.example.com",
                hasSubdomain: false,
                domainCertResolver: null,
                preferWildcardCert: null
            })
        );
    });

    it("uses the global defaults when the resource has no domain", () => {
        traefikConfig.prefer_wildcard_cert = true;

        const tls = buildSiteResourceTls({
            fullDomain: "app.int.example.com",
            domain: null
        });

        assert.equal(tls.certResolver, traefikConfig.cert_resolver);
        assert.deepEqual(tls.domains, [{ main: "*.int.example.com" }]);
    });

    it("adds no wildcard when the domain turns preferWildcardCert off", () => {
        traefikConfig.prefer_wildcard_cert = true;

        const tls = buildSiteResourceTls({
            fullDomain: "app.int.example.com",
            domain: {
                baseDomain: "int.example.com",
                certResolver: null,
                preferWildcardCert: false
            }
        });

        assert.equal(tls.domains, undefined);
    });
});
