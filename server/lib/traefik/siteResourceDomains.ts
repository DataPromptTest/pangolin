import type { SiteResourceCertDomain } from "./certResolver";

/**
 * One site resource row as selected by the Traefik config generators, with the
 * domain columns left-joined on siteResources.domainId (null when the resource
 * has no domain).
 */
export type SiteResourceDomainRow = {
    fullDomain: string | null;
    domainBaseDomain: string | null;
    domainCertResolver: string | null;
    domainPreferWildcardCert: boolean | null;
};

/**
 * Build the map from a site resource host name (fullDomain) to the settings of
 * the domain that holds it. Rows without a domain are left out, so callers get
 * `undefined` for them and fall back to the global defaults.
 */
export function buildSiteResourceDomainMap(
    rows: SiteResourceDomainRow[]
): Map<string, SiteResourceCertDomain> {
    const map = new Map<string, SiteResourceCertDomain>();
    for (const row of rows) {
        if (!row.fullDomain || !row.domainBaseDomain) {
            continue;
        }
        map.set(row.fullDomain, {
            baseDomain: row.domainBaseDomain,
            certResolver: row.domainCertResolver,
            preferWildcardCert: row.domainPreferWildcardCert
        });
    }
    return map;
}
