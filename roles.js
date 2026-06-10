/* roles.js — modular role & industry intelligence (Module 20: open-source extensibility).
   Each role mirrors what a per-industry taxonomy file (e.g. analytics.json) would hold:
     industry  — specific industry label shown to the user
     category  — broad career category
     aliases   — title phrases used to detect the role from a job description
     core      — canonical skills (must exist in data.js SKILLS) that define the role
     typical   — number of skills a strong professional in this role typically lists
   To extend ResumeIQ for a new role, add one object here (or split into JSON files
   loaded by a build step) and ensure its `core` skills exist in SKILLS. */

const ROLE_LIBRARY = {
  "Software Engineer": { industry: "Software Engineering", category: "Engineering & Development",
    aliases: ["software engineer", "software developer", "sde", "backend developer", "frontend developer", "full stack developer", "full-stack", "web developer", "programmer"],
    core: ["JavaScript", "TypeScript", "Python", "Java", "React", "Node.js", "SQL", "Git", "REST API", "Docker", "Data Structures", "System Design"], typical: 18 },
  "DevOps Engineer": { industry: "Cloud Infrastructure", category: "Engineering & Development",
    aliases: ["devops", "devops engineer", "site reliability engineer", "sre", "platform engineer"],
    core: ["Docker", "Kubernetes", "Terraform", "CI/CD", "AWS", "Jenkins", "Linux", "Ansible", "Prometheus", "Grafana", "Cloud Monitoring", "Git"], typical: 18 },
  "Cloud Engineer": { industry: "Cloud Infrastructure", category: "Engineering & Development",
    aliases: ["cloud engineer", "cloud architect", "aws engineer", "azure engineer"],
    core: ["AWS", "Azure", "Google Cloud", "Terraform", "Kubernetes", "Docker", "Linux", "Cloud Monitoring", "CI/CD", "Networking"], typical: 16 },
  "Data Analyst": { industry: "Business Intelligence", category: "Data & Analytics",
    aliases: ["data analyst", "analytics analyst", "bi analyst", "business intelligence analyst", "reporting analyst"],
    core: ["SQL", "Excel", "Python", "Data Analysis", "Statistics", "Data Visualization", "Tableau", "Power BI", "ETL"], typical: 16 },
  "Data Scientist": { industry: "Data Science & AI", category: "Data & Analytics",
    aliases: ["data scientist", "machine learning engineer", "ml engineer", "ai engineer"],
    core: ["Python", "Machine Learning", "Statistics", "SQL", "Pandas", "Deep Learning", "NLP", "Data Visualization", "scikit-learn"], typical: 18 },
  "Business Analyst": { industry: "Business Analysis", category: "Business & Strategy",
    aliases: ["business analyst", "ba", "systems analyst", "process analyst"],
    core: ["Business Analysis", "SQL", "Excel", "Stakeholder Management", "Data Analysis", "Requirements Gathering", "Power BI", "Process Improvement"], typical: 15 },
  "Cybersecurity Analyst": { industry: "Cybersecurity", category: "Engineering & Development",
    aliases: ["cybersecurity analyst", "security analyst", "soc analyst", "information security analyst", "security engineer"],
    core: ["Cybersecurity", "SIEM", "Penetration Testing", "Vulnerability Assessment", "Firewalls", "Incident Response", "Network Security", "Linux"], typical: 20 },
  "Financial Analyst": { industry: "Finance", category: "Finance & Accounting",
    aliases: ["financial analyst", "finance analyst", "fp&a", "investment analyst"],
    core: ["Financial Modeling", "Excel", "Valuation", "Forecasting", "Financial Reporting", "Budgeting", "Variance Analysis", "SQL"], typical: 16 },
  "Accountant": { industry: "Accounting", category: "Finance & Accounting",
    aliases: ["accountant", "staff accountant", "bookkeeper", "accounting"],
    core: ["Accounting", "Accounts Payable", "Accounts Receivable", "Reconciliation", "QuickBooks", "Auditing", "Taxation", "Excel"], typical: 14 },
  "Marketing Manager": { industry: "Marketing", category: "Marketing & Growth",
    aliases: ["marketing manager", "marketing specialist", "digital marketer", "growth marketer"],
    core: ["Digital Marketing", "SEO", "SEM", "Content Marketing", "Google Analytics", "Social Media Marketing", "Email Marketing", "Brand Management"], typical: 16 },
  "HR Manager": { industry: "Human Resources", category: "People & Operations",
    aliases: ["hr manager", "human resources", "hr generalist", "talent acquisition", "recruiter"],
    core: ["Recruiting", "Talent Acquisition", "Onboarding", "Employee Relations", "HRIS", "Performance Management", "Payroll", "Communication"], typical: 14 },
  "Sales Representative": { industry: "Sales", category: "Sales & Customer",
    aliases: ["sales representative", "sales executive", "account executive", "sales manager", "business development"],
    core: ["Sales", "Lead Generation", "CRM", "Salesforce", "Negotiation", "Account Management", "Cold Calling", "Communication"], typical: 13 },
  "Operations Manager": { industry: "Operations", category: "People & Operations",
    aliases: ["operations manager", "operations analyst", "ops manager"],
    core: ["Operations Management", "Process Improvement", "Six Sigma", "Lean Manufacturing", "Project Management", "Supply Chain Management", "ERP", "Leadership"], typical: 15 },
  "Supply Chain Analyst": { industry: "Supply Chain", category: "People & Operations",
    aliases: ["supply chain analyst", "supply chain manager", "logistics analyst", "procurement analyst"],
    core: ["Supply Chain Management", "Logistics", "Inventory Management", "Procurement", "Demand Planning", "Excel", "ERP", "Data Analysis"], typical: 15 },
  "UI/UX Designer": { industry: "Design", category: "Design & Product",
    aliases: ["ui/ux designer", "ux designer", "ui designer", "product designer", "interaction designer"],
    core: ["UI/UX", "Figma", "Wireframing", "Prototyping", "User Research", "Design Systems", "Adobe XD", "Usability Testing"], typical: 14 },
  "Product Manager": { industry: "Product Management", category: "Design & Product",
    aliases: ["product manager", "product owner", "associate product manager", "technical product manager"],
    core: ["Product Management", "Roadmapping", "User Stories", "Agile", "Stakeholder Management", "A/B Testing", "Data Analysis", "Wireframing"], typical: 15 },
  "Healthcare Professional": { industry: "Healthcare", category: "Healthcare & Life Sciences",
    aliases: ["nurse", "registered nurse", "healthcare", "clinical", "medical assistant", "physician"],
    core: ["Patient Care", "EMR", "HIPAA", "Clinical Research", "Medical Coding", "Nursing", "Communication"], typical: 13 },
  "Teacher / Educator": { industry: "Education", category: "Education & Training",
    aliases: ["teacher", "educator", "instructor", "professor", "lecturer", "tutor"],
    core: ["Curriculum Development", "Lesson Planning", "Classroom Management", "Student Assessment", "Communication", "E-Learning"], typical: 12 },
  "Legal Professional": { industry: "Legal", category: "Legal & Compliance",
    aliases: ["lawyer", "attorney", "legal counsel", "paralegal", "legal analyst"],
    core: ["Litigation", "Contract Law", "Legal Research", "Regulatory Compliance", "Due Diligence", "Contract Negotiation"], typical: 13 },
  "Research Scientist": { industry: "Research", category: "Research & Science",
    aliases: ["research scientist", "researcher", "research associate", "research analyst"],
    core: ["Research", "Quantitative Research", "Qualitative Research", "Data Analysis", "Literature Review", "Statistics", "Experimental Design"], typical: 14 },
  "Regulatory / Pharma": { industry: "Pharmaceutical", category: "Healthcare & Life Sciences",
    aliases: ["regulatory affairs", "pharmaceutical", "clinical research associate", "pharmacovigilance"],
    core: ["Clinical Trials", "GMP", "Regulatory Affairs", "Pharmacovigilance", "Quality Control", "Drug Development"], typical: 14 },
  "Management Consultant": { industry: "Consulting", category: "Business & Strategy",
    aliases: ["management consultant", "consultant", "strategy consultant", "business consultant"],
    core: ["Management Consulting", "Business Strategy", "Process Improvement", "Stakeholder Management", "Change Management", "Data Analysis", "Presentation Skills"], typical: 15 }
};

// Broad industry classification buckets (keyword voting).
const INDUSTRY_KEYWORDS = {
  "Technology": ["software", "developer", "engineering", "application", "api", "programming", "cloud", "code", "system", "technical"],
  "Data & Analytics": ["data", "analytics", "analysis", "dashboard", "reporting", "insights", "visualization", "statistics"],
  "Cybersecurity": ["security", "cyber", "threat", "vulnerability", "penetration", "firewall", "incident", "soc"],
  "Finance": ["financial", "finance", "investment", "valuation", "portfolio", "banking", "equity", "budget", "forecast"],
  "Accounting": ["accounting", "audit", "tax", "reconciliation", "payable", "receivable", "ledger"],
  "Marketing": ["marketing", "campaign", "brand", "seo", "content", "social media", "advertising", "audience"],
  "Sales": ["sales", "revenue", "quota", "pipeline", "prospect", "account", "lead", "closing"],
  "Human Resources": ["recruiting", "talent", "onboarding", "employee", "payroll", "hiring", "workforce", "hr"],
  "Operations": ["operations", "process", "efficiency", "workflow", "optimization", "logistics"],
  "Supply Chain": ["supply chain", "procurement", "inventory", "warehouse", "demand planning", "sourcing", "distribution"],
  "Healthcare": ["patient", "clinical", "medical", "healthcare", "nursing", "hospital", "care", "diagnosis"],
  "Legal": ["legal", "litigation", "contract", "compliance", "attorney", "regulatory", "counsel"],
  "Education": ["teaching", "curriculum", "students", "classroom", "learning", "education", "academic"],
  "Manufacturing": ["manufacturing", "production", "assembly", "lean", "six sigma", "fabrication"],
  "Consulting": ["consulting", "strategy", "stakeholder", "client", "advisory", "transformation"],
  "Research": ["research", "experiment", "study", "publication", "laboratory", "hypothesis"]
};

const SENIOR_RX = /\b(senior|sr\.?|lead|principal|staff|head of|director|vp|chief|architect|manager)\b/i;
const ENTRY_RX = /\b(intern|internship|entry[- ]?level|junior|jr\.?|graduate|fresher|trainee)\b/i;
