import config from "@server/lib/config";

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

/**
 * Build the Traefik `tls` block for a private (site) resource in HTTP mode
 * with SSL. With a domain it is exactly what a public resource on the same
 * host name and domain gets: the domain's certificate resolver and wildcard
 * preference, and no wildcard of the parent for a resource on the domain's own
 * name. Without a domain the global defaults apply.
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

    if (!domain) {
        return buildWildcardTls({ fullDomain, hasSubdomain: true });
    }

    return buildWildcardTls({
        fullDomain,
        hasSubdomain: fullDomain !== domain.baseDomain,
        domainCertResolver: domain.certResolver,
        preferWildcardCert: domain.preferWildcardCert
    });
}
