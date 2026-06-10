/* keyword-map.js — recruiter-facing related keywords for each skill (Issue 6).
   When a skill is missing, we suggest the surrounding vocabulary recruiters
   and ATS systems expect to see alongside it. */

const KEYWORD_SUGGESTIONS = {
  "Power BI": ["Business Intelligence", "Dashboard Development", "Data Visualization", "DAX", "Power Query"],
  "Tableau": ["Data Visualization", "Dashboard Design", "Business Intelligence", "Interactive Reports", "KPI Reporting"],
  "SQL": ["Database Querying", "Relational Databases", "Query Optimization", "Data Manipulation", "Joins & Aggregations"],
  "Python": ["Scripting", "Automation", "Data Pipelines", "Pandas", "API Integration"],
  "Excel": ["Pivot Tables", "VLOOKUP", "Data Cleaning", "Macros", "Financial Modeling"],
  "Machine Learning": ["Predictive Modeling", "Model Training", "Feature Engineering", "Classification", "Regression"],
  "Deep Learning": ["Neural Networks", "Computer Vision", "Model Optimization", "TensorFlow", "PyTorch"],
  "NLP": ["Text Classification", "Named Entity Recognition", "Sentiment Analysis", "Tokenization", "Embeddings"],
  "ETL": ["Data Pipelines", "Data Warehousing", "Data Integration", "Workflow Orchestration", "Batch Processing"],
  "Data Analysis": ["Exploratory Analysis", "Trend Analysis", "Reporting", "Data-Driven Decisions", "Insights"],
  "Data Visualization": ["Dashboards", "Charts & Graphs", "Storytelling with Data", "Reporting", "KPI Tracking"],
  "Statistics": ["Hypothesis Testing", "Regression Analysis", "A/B Testing", "Probability", "Statistical Modeling"],
  "AWS": ["Cloud Computing", "EC2", "S3", "Lambda", "Cloud Infrastructure"],
  "Azure": ["Cloud Computing", "Azure DevOps", "Azure Functions", "Cloud Infrastructure", "Blob Storage"],
  "Google Cloud": ["Cloud Computing", "BigQuery", "Cloud Functions", "GCP Infrastructure", "Cloud Storage"],
  "Docker": ["Containerization", "Container Orchestration", "Microservices", "Image Building", "DevOps"],
  "Kubernetes": ["Container Orchestration", "Cluster Management", "Helm", "Scaling", "Cloud-Native"],
  "CI/CD": ["Build Automation", "Pipelines", "Continuous Delivery", "Deployment Automation", "DevOps"],
  "React": ["Component Architecture", "Hooks", "State Management", "Single Page Applications", "Frontend Development"],
  "Angular": ["TypeScript", "Component Architecture", "RxJS", "Single Page Applications", "Frontend Development"],
  "Vue": ["Component Architecture", "Reactivity", "Single Page Applications", "Frontend Development", "Vuex"],
  "JavaScript": ["ES6", "DOM Manipulation", "Asynchronous Programming", "Frontend Development", "Web Development"],
  "TypeScript": ["Static Typing", "Type Safety", "Interfaces", "Scalable Frontend", "Tooling"],
  "Node.js": ["Backend Development", "REST APIs", "Express", "Server-Side JavaScript", "Microservices"],
  "Java": ["Object-Oriented Programming", "Spring", "Backend Development", "Multithreading", "JVM"],
  "REST API": ["API Design", "Endpoints", "JSON", "Integration", "Web Services"],
  "GraphQL": ["API Design", "Schemas", "Resolvers", "Query Language", "Integration"],
  "MongoDB": ["NoSQL", "Document Databases", "Aggregation", "Schema Design", "Data Modeling"],
  "PostgreSQL": ["Relational Databases", "SQL", "Indexing", "Query Optimization", "Data Modeling"],
  "Git": ["Version Control", "Branching", "Pull Requests", "Code Collaboration", "GitHub"],
  "Agile": ["Scrum", "Sprints", "Backlog Management", "Iterative Delivery", "Stand-ups"],
  "Scrum": ["Agile", "Sprint Planning", "Retrospectives", "Backlog Grooming", "Story Points"],
  "Project Management": ["Stakeholder Management", "Roadmapping", "Resource Planning", "Risk Management", "Delivery"],
  "Communication": ["Stakeholder Communication", "Presentations", "Cross-Functional Collaboration", "Documentation", "Reporting"],
  "Leadership": ["Team Leadership", "Mentoring", "Decision Making", "Strategic Planning", "Ownership"],
  "Stakeholder Management": ["Cross-Functional Collaboration", "Requirements Gathering", "Communication", "Expectation Setting", "Reporting"],
  "Problem Solving": ["Analytical Thinking", "Root Cause Analysis", "Critical Thinking", "Troubleshooting", "Decision Making"],
  "Business Analysis": ["Requirements Gathering", "Process Mapping", "Gap Analysis", "Stakeholder Management", "Documentation"],
  "SEO": ["Keyword Research", "On-Page Optimization", "Search Rankings", "Content Strategy", "Analytics"],
  "Digital Marketing": ["Campaign Management", "Content Strategy", "SEO", "Analytics", "Conversion Optimization"],
  "Figma": ["UI Design", "Prototyping", "Wireframing", "Design Systems", "Component Libraries"],
  "UI/UX": ["User Research", "Wireframing", "Prototyping", "Usability Testing", "Interaction Design"]
};

// Generic fallback: derive sensible related terms from the skill name itself.
function suggestKeywords(skill) {
  if (KEYWORD_SUGGESTIONS[skill]) return KEYWORD_SUGGESTIONS[skill];
  return [`${skill} experience`, `Hands-on ${skill}`, `${skill} projects`, `Applied ${skill}`];
}
