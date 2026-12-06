/**
 * CV text -> structured facts (UserFacts), with simple rules (no AI).
 * Fast, free, and predictable; the user corrects anything on the
 * "What we read" panel.
 */
import { KNOWN_CITIES, titleCase } from "./match";
import { canonicalCompany, canonicalSchool, containsPhrase, findCompanies, findSchools } from "./normalize";
import type { UserFacts } from "./types";

export const SKILLS = [
  // cloud & infra
  "AWS", "GCP", "Azure", "Lambda", "API Gateway", "Step Functions", "DynamoDB", "S3", "EventBridge", "SQS", "SNS", "Cognito", "IAM", "CloudWatch",
  "EC2", "ECS", "EKS", "Fargate", "CloudFormation", "Terraform", "Pulumi", "Ansible", "Docker", "Kubernetes", "Helm", "Istio", "Linux", "Bash", "Nginx",
  "GitHub Actions", "Jenkins", "GitLab CI", "ArgoCD", "CI/CD", "Prometheus", "Grafana", "Alertmanager", "OpenTelemetry", "Datadog", "ELK", "Loki",
  "OAuth2", "PKCE", "JWT", "RBAC", "Vault", "Serverless",
  // languages & web
  "Python", "Go", "Golang", "Java", "Kotlin", "C++", "C#", "Rust", "Ruby", "PHP", "JavaScript", "TypeScript", "SQL", "Swift", "Dart", "Scala",
  "React", "Next.js", "Node.js", "Express", "Vue", "Angular", "Svelte", "Tailwind", "HTML", "CSS", "Redux", "GraphQL", "REST", "gRPC", "WebSockets",
  "Django", "Flask", "FastAPI", "Spring Boot", "Rails", "Laravel", "Flutter", "React Native", "Android", "iOS",
  // data & AI
  "PostgreSQL", "MySQL", "MongoDB", "Redis", "Kafka", "RabbitMQ", "Elasticsearch", "Snowflake", "BigQuery", "Spark", "Airflow", "dbt",
  "Pandas", "NumPy", "PyTorch", "TensorFlow", "scikit-learn", "LLM", "RAG", "LangChain", "Hugging Face", "NLP", "Computer Vision", "Machine Learning",
  // product & other
  "Figma", "Product Management", "SEO", "Growth", "Excel", "Power BI", "Tableau", "Git",
];

const SECTOR_WORDS: Record<string, string[]> = {
  Payments: ["payment", "payments", "upi", "payouts", "cross-border"],
  Fintech: ["fintech", "banking", "lending", "trading"],
  "Developer tools": ["developer tools", "devtools", "sdk", "open source", "opentelemetry"],
  Observability: ["observability", "prometheus", "grafana", "opentelemetry", "monitoring"],
  "Infrastructure as code": ["terraform", "infrastructure as code"],
  "Cloud": ["aws", "cloud", "kubernetes"],
  "Security": ["security", "least-privilege", "iam", "oauth"],
  AI: ["llm", "machine learning", "ai ", "deep learning"],
  Edtech: ["edtech", "teaching", "tutoring"],
  "E-commerce": ["e-commerce", "ecommerce", "marketplace"],
  "Health tech": ["healthcare", "health tech", "fitness"],
};

const MONTH = "(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?";
const DATE_RE = new RegExp(`(${MONTH}\\s+\\d{4}|\\b(19|20)\\d{2}\\s*(–|-|to)\\s*((19|20)\\d{2}|present|current))`, "i");

export function emptyFacts(): UserFacts {
  return { name: "", email: "", headline: "", schools: [], companies: [], skills: [], interests: [], hometown: "", city: "", goal: "" };
}

export function extractFacts(cvText: string): UserFacts {
  const text = cvText.replace(/\r/g, "");
  const lines = text.split("\n").map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean);
  const lower = text.toLowerCase();

  // name: first short line made of letters only (CVs almost always start with it)
  const nameLine = lines.find((l) => /^[A-Za-z][A-Za-z .'-]{2,40}$/.test(l) && l.split(" ").length <= 4) ?? "";
  const name = titleCase(nameLine.toLowerCase());

  const email = text.match(/[\w.+-]+@[\w-]+\.[\w.-]+/)?.[0] ?? "";

  // headline: the line under the name if it looks like a title
  const nameIdx = lines.indexOf(nameLine);
  const next = lines[nameIdx + 1] ?? "";
  const headline = next && !next.includes("@") && next.length < 90 ? next.replace(/\s*\|\s*/g, " · ") : "";

  // city: first known city mentioned in the first few lines (the contact block)
  const top = lines.slice(0, 6).join(" ").toLowerCase();
  const city = KNOWN_CITIES.find((c) => containsPhrase(top, c)) ?? KNOWN_CITIES.find((c) => containsPhrase(lower, c)) ?? "";

  // schools: dictionary hits + any "... Institute/University/College ..." phrase
  const schools = new Set(findSchools(text));
  for (const l of lines) {
    const m = l.match(/([A-Z][A-Za-z.&' ]*(Institute|University|College|School of)[A-Za-z.&' ]*)/);
    if (m && m[1].length < 80) schools.add(canonicalSchool(m[1].replace(/\s+(India|of India)$/i, "").trim()));
  }

  // companies: dictionary hits + "Role, Company, Place  <date>" lines
  const companies = new Set(findCompanies(text));
  for (const l of lines) {
    if (!DATE_RE.test(l)) continue;
    if (/(institute|university|college|school|b\.?tech|bachelor|master|cgpa|gpa)/i.test(l)) continue;
    const beforeDate = l.split(DATE_RE)[0];
    const parts = beforeDate.split(/,| at | @ | \| | – | - /).map((p) => p.trim()).filter(Boolean);
    if (parts.length >= 2) {
      const raw = parts[1].replace(/\b(inc|ltd|llc|pvt|private|limited|technologies|corp)\.?$/i, "").trim();
      if (raw && raw.length < 40 && /^[A-Z]/.test(raw)) companies.add(canonicalCompany(raw));
    }
  }

  const skills = SKILLS.filter((s) => containsPhrase(lower, s.toLowerCase()));
  const interests = Object.entries(SECTOR_WORDS)
    .filter(([, words]) => words.some((w) => (w.endsWith(" ") ? lower.includes(w) : containsPhrase(lower, w))))
    .map(([k]) => k);

  const goal = /open to remote|remote/i.test(lines.slice(0, 6).join(" ")) ? "Open to remote roles" : "";

  return {
    name,
    email,
    headline,
    schools: [...schools].filter(Boolean),
    companies: [...companies].filter(Boolean),
    skills,
    interests,
    hometown: "",
    city: city ? titleCase(city) : "",
    goal,
  };
}
