import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { db, domains } from "@server/db";
import config from "@server/lib/config";
import { eq } from "drizzle-orm";
import { createTestOrg, deleteTestOrg, testId } from "@test/db";
import { buildSiteResourceTls, buildWildcardTls } from "./certResolver";

const domainIds = {
    withSettings: testId("domain-settings"),
    withNeither: testId("domain-neither")
};

let orgId: string;

before(async () => {
    orgId = await createTestOrg();
    await db.insert(domains).values([
        {
            domainId: domainIds.withSettings,
            baseDomain: "int.example.com",
            certResolver: "dns-resolver",
            preferWildcardCert: true
        },
        {
            domainId: domainIds.withNeither,
            baseDomain: "other.example.com",
            certResolver: null,
            preferWildcardCert: null
        }
    ]);
});

after(async () => {
    for (const domainId of Object.values(domainIds)) {
        await db.delete(domains).where(eq(domains.domainId, domainId));
    }
    if (orgId) await deleteTestOrg(orgId);
});

async function loadDomain(domainId: string) {
    const [row] = await db
        .select()
        .from(domains)
        .where(eq(domains.domainId, domainId));
    assert.ok(row, "test domain row exists");
    return row;
}

test("private HTTP resource gets the domain's certificate resolver (rule 1)", async () => {
    const domain = await loadDomain(domainIds.withSettings);
    const tls = buildSiteResourceTls({
        fullDomain: "t.int.example.com",
        domain
    });
    assert.equal(tls.certResolver, "dns-resolver");
});

test("private HTTP resource asks for the wildcard of its host name when the domain prefers it (rule 2)", async () => {
    const domain = await loadDomain(domainIds.withSettings);
    const tls = buildSiteResourceTls({
        fullDomain: "t.int.example.com",
        domain
    });
    assert.deepEqual(tls.domains, [{ main: "*.int.example.com" }]);
});

test("private resource gets the same tls block as a public resource with the same host name (rule 3)", async () => {
    const domain = await loadDomain(domainIds.withSettings);
    const privateTls = buildSiteResourceTls({
        fullDomain: "t.int.example.com",
        domain
    });
    const publicTls = buildWildcardTls({
        fullDomain: "t.int.example.com",
        hasSubdomain: true,
        domainCertResolver: domain.certResolver,
        preferWildcardCert: domain.preferWildcardCert
    });
    assert.deepEqual(privateTls, publicTls);
});

test("private resource on the domain's own name does not ask for a wildcard of its parent (rule 3)", async () => {
    const domain = await loadDomain(domainIds.withSettings);
    const privateTls = buildSiteResourceTls({
        fullDomain: "int.example.com",
        domain
    });
    assert.deepEqual(privateTls.domains, [{ main: "int.example.com" }]);

    const publicTls = buildWildcardTls({
        fullDomain: "int.example.com",
        hasSubdomain: false,
        domainCertResolver: domain.certResolver,
        preferWildcardCert: domain.preferWildcardCert
    });
    assert.deepEqual(privateTls, publicTls);
});

test("domain that sets neither value keeps the global defaults (rule 4)", async () => {
    const domain = await loadDomain(domainIds.withNeither);
    const tls = buildSiteResourceTls({
        fullDomain: "t.other.example.com",
        domain
    });
    assert.deepEqual(
        tls,
        buildWildcardTls({
            fullDomain: "t.other.example.com",
            hasSubdomain: true
        })
    );
    assert.equal(tls.certResolver, config.getRawConfig().traefik.cert_resolver);
});

test("private resource without a domain keeps the global defaults (rule 4)", () => {
    const tls = buildSiteResourceTls({
        fullDomain: "t.other.example.com",
        domain: null
    });
    assert.deepEqual(
        tls,
        buildWildcardTls({
            fullDomain: "t.other.example.com",
            hasSubdomain: true
        })
    );
});
