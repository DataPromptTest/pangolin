export type SiteResourceDomainSettings = {
    baseDomain: string | null;
    certResolver: string | null;
    preferWildcardCert: boolean | null;
};

export type SiteResourceDomainRow = {
    fullDomain: string | null;
    domainBaseDomain: string | null;
    domainCertResolver: string | null;
    domainPreferWildcardCert: boolean | null;
};

/**
 * Map the host name (fullDomain) of each private (site) resource to the
 * settings of its domain. The rows come from a query that left-joins
 * `domains`, so a resource without a domain has no entry in the map.
 */
export function buildSiteResourceDomainMap(
    rows: SiteResourceDomainRow[]
): Map<string, SiteResourceDomainSettings> {
    const map = new Map<string, SiteResourceDomainSettings>();
    for (const row of rows) {
        if (!row.fullDomain || row.domainBaseDomain === null) continue;
        map.set(row.fullDomain, {
            baseDomain: row.domainBaseDomain,
            certResolver: row.domainCertResolver,
            preferWildcardCert: row.domainPreferWildcardCert
        });
    }
    return map;
}
