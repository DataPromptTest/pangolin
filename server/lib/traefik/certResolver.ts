import config from "@server/lib/config";

/**
 * TLS block for a private (site) resource in HTTP mode with SSL. It uses the
 * certificate resolver and wildcard preference of the resource's domain, so a
 * private resource gets the same tls block as a public resource with the same
 * host name. A resource on the domain's own name is not a subdomain, so it does
 * not ask for a wildcard of its parent. Without a domain, or when the domain
 * sets neither value, the global defaults apply as before.
 */
export function buildSiteResourceTls(params: {
    fullDomain: string;
    domain?: {
        baseDomain: string | null;
        certResolver: string | null;
        preferWildcardCert: boolean | null;
    } | null;
}): ReturnType<typeof buildWildcardTls> {
    const { fullDomain, domain } = params;
    const domainSetsTls =
        !!domain &&
        (!!domain.certResolver ||
            (domain.preferWildcardCert !== null &&
                domain.preferWildcardCert !== undefined));

    if (!domain || !domainSetsTls) {
        return buildWildcardTls({ fullDomain, hasSubdomain: true });
    }

    return buildWildcardTls({
        fullDomain,
        hasSubdomain: fullDomain !== domain.baseDomain,
        domainCertResolver: domain.certResolver,
        preferWildcardCert: domain.preferWildcardCert
    });
}

/**
 * Build the Traefik `tls` block for a domain using the cert-resolver /
 * wildcard-cert logic shared by both the OSS and private Traefik config
 * generators (used whenever certs are obtained directly via ACME rather
 * than through pangolin-dns).
 */
export function buildWildcardTls(params: {
    fullDomain: string;
    hasSubdomain: boolean;
    domainCertResolver?: string | null;
    preferWildcardCert?: boolean | null;
    matchBaseDomain?: boolean | null;
}): {
    certResolver: string | undefined;
    domains?: { main: string; sans?: string[] }[];
} {
    const {
        fullDomain,
        hasSubdomain,
        domainCertResolver,
        preferWildcardCert,
        matchBaseDomain
    } = params;

    const domainParts = fullDomain.split(".");
    let wildCard =
        domainParts.length <= 2
            ? `*.${domainParts.join(".")}`
            : `*.${domainParts.slice(1).join(".")}`;
    if (!hasSubdomain) {
        wildCard = fullDomain;
    }

    const globalDefaultResolver = config.getRawConfig().traefik.cert_resolver;
    const globalDefaultPreferWildcard =
        config.getRawConfig().traefik.prefer_wildcard_cert;

    const resolverName = domainCertResolver
        ? domainCertResolver.trim()
        : globalDefaultResolver;

    const preferWildcard =
        preferWildcardCert !== undefined && preferWildcardCert !== null
            ? preferWildcardCert
            : globalDefaultPreferWildcard;

    // A wildcard cert does not cover the name it sits under
    const baseDomainSans =
        matchBaseDomain && fullDomain.startsWith("*.")
            ? { sans: [fullDomain.slice(2)] }
            : {};

    return {
        certResolver: resolverName,
        ...(preferWildcard
            ? { domains: [{ main: wildCard, ...baseDomainSans }] }
            : {})
    };
}
