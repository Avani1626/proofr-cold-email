/**
 * Startups in the database whose main product is open source, and the repo
 * a newcomer would contribute to. Every repo was checked to exist (git ls-remote).
 * `stack` is what the codebase is written in / about, used to match issues to a CV.
 */
export type OpenSourceRepo = { startupId: string; repo: string; stack: string[]; about: string };

export const OPEN_SOURCE: OpenSourceRepo[] = [
  { startupId: "signoz", repo: "SigNoz/signoz", stack: ["Go", "TypeScript", "React", "OpenTelemetry", "ClickHouse", "Kubernetes", "Docker"], about: "Open-source observability: logs, metrics and traces on OpenTelemetry" },
  { startupId: "hasura", repo: "hasura/graphql-engine", stack: ["Haskell", "TypeScript", "GraphQL", "Postgres", "Docker"], about: "Instant GraphQL and REST APIs on your databases" },
  { startupId: "juspay", repo: "juspay/hyperswitch", stack: ["Rust", "Postgres", "Redis", "Docker", "Kubernetes", "payments"], about: "Open-source payments switch" },
  { startupId: "appsmith", repo: "appsmithorg/appsmith", stack: ["TypeScript", "React", "Java", "MongoDB", "Docker", "Kubernetes"], about: "Low-code platform for internal tools" },
  { startupId: "tooljet", repo: "ToolJet/ToolJet", stack: ["TypeScript", "React", "Node.js", "Postgres", "Docker"], about: "Low-code platform for internal tools" },
  { startupId: "hoppscotch", repo: "hoppscotch/hoppscotch", stack: ["TypeScript", "Vue", "Node.js", "API", "Docker"], about: "Open-source API development platform" },
  { startupId: "postman", repo: "postmanlabs/newman", stack: ["JavaScript", "Node.js", "API", "CI/CD"], about: "Postman's command-line collection runner, used in CI pipelines" },
  { startupId: "harness", repo: "harness/harness", stack: ["Go", "TypeScript", "CI/CD", "Docker", "Kubernetes", "Git"], about: "Open-source code hosting and CI/CD (formerly Gitness)" },
  { startupId: "posthog", repo: "PostHog/posthog", stack: ["Python", "Django", "TypeScript", "React", "ClickHouse", "Kubernetes"], about: "Open-source product analytics" },
  { startupId: "supabase", repo: "supabase/supabase", stack: ["TypeScript", "React", "Postgres", "Docker", "Next.js"], about: "Open-source Postgres development platform" },
  { startupId: "grafana-labs", repo: "grafana/grafana", stack: ["Go", "TypeScript", "React", "Prometheus", "observability", "Kubernetes"], about: "Open-source dashboards for metrics, logs and traces" },
  { startupId: "grafana-labs", repo: "grafana/loki", stack: ["Go", "Kubernetes", "Helm", "observability", "logging", "AWS", "S3"], about: "Log aggregation system inspired by Prometheus" },
  { startupId: "tailscale", repo: "tailscale/tailscale", stack: ["Go", "networking", "WireGuard", "Kubernetes", "Linux"], about: "WireGuard-based private networking" },
  { startupId: "pulumi", repo: "pulumi/pulumi", stack: ["Go", "Python", "TypeScript", "infrastructure as code", "AWS", "Kubernetes", "Terraform"], about: "Infrastructure as code in real programming languages" },
  { startupId: "spacelift", repo: "spacelift-io/spacectl", stack: ["Go", "Terraform", "infrastructure as code", "CI/CD"], about: "Spacelift's command-line tool" },
  { startupId: "honeycomb", repo: "honeycombio/refinery", stack: ["Go", "OpenTelemetry", "tracing", "observability", "Kubernetes"], about: "Trace-aware sampling proxy for OpenTelemetry data" },
  { startupId: "temporal", repo: "temporalio/temporal", stack: ["Go", "distributed systems", "workflows", "Docker", "Kubernetes"], about: "Durable execution platform for workflows" },
  { startupId: "vercel", repo: "vercel/next.js", stack: ["TypeScript", "JavaScript", "React", "Node.js", "Rust"], about: "The React framework" },
  { startupId: "kong", repo: "Kong/kong", stack: ["Lua", "Nginx", "API", "Kubernetes", "Docker", "Postgres"], about: "Cloud-native API gateway" },
];

export const REPO_BY_NAME = new Map(OPEN_SOURCE.map((r) => [r.repo.toLowerCase(), r]));
