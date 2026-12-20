/* data.js — skill taxonomy, stopwords, and a sample resume + JD.
   SKILLS maps a canonical display name to a list of aliases (lowercase).
   Matching any alias counts as a hit for that canonical skill. */

const SKILLS = {
  // Programming languages
  "JavaScript": ["javascript", "js"],
  "TypeScript": ["typescript", "ts"],
  "Python": ["python"],
  "Java": ["java"],
  "C++": ["c++", "cpp"],
  "C#": ["c#", "c sharp", "csharp"],
  "Go": ["golang", "go lang"],
  "Rust": ["rust"],
  "PHP": ["php"],
  "Ruby": ["ruby"],
  "Swift": ["swift"],
  "Kotlin": ["kotlin"],
  "SQL": ["sql"],
  "R": ["r programming"],
  "Scala": ["scala"],
  "MATLAB": ["matlab"],

  // Web / frontend
  "HTML": ["html", "html5"],
  "CSS": ["css", "css3"],
  "React": ["react", "react.js", "reactjs"],
  "Next.js": ["next.js", "nextjs"],
  "Angular": ["angular", "angular.js", "angularjs"],
  "Vue": ["vue", "vue.js", "vuejs"],
  "Tailwind CSS": ["tailwind", "tailwind css"],
  "Redux": ["redux"],
  "jQuery": ["jquery"],
  "Sass": ["sass", "scss"],
  "Bootstrap": ["bootstrap"],

  // Backend / APIs
  "Node.js": ["node", "node.js", "nodejs"],
  "Express": ["express", "express.js"],
  "Django": ["django"],
  "Flask": ["flask"],
  "FastAPI": ["fastapi"],
  "Spring Boot": ["spring boot", "spring"],
  ".NET": [".net", "dotnet", "asp.net"],
  "GraphQL": ["graphql"],
  "REST API": ["rest", "rest api", "restful", "restful api"],
  "Microservices": ["microservices", "microservice"],

  // Databases
  "PostgreSQL": ["postgresql", "postgres"],
  "MySQL": ["mysql"],
  "MongoDB": ["mongodb", "mongo"],
  "Redis": ["redis"],
  "SQLite": ["sqlite"],
  "Oracle": ["oracle db", "oracle database"],
  "Elasticsearch": ["elasticsearch", "elastic search"],

  // Cloud / DevOps
  "AWS": ["aws", "amazon web services"],
  "Azure": ["azure", "microsoft azure"],
  "Google Cloud": ["gcp", "google cloud"],
  "Docker": ["docker"],
  "Kubernetes": ["kubernetes", "k8s"],
  "CI/CD": ["ci/cd", "ci cd", "continuous integration", "continuous deployment"],
  "Jenkins": ["jenkins"],
  "Terraform": ["terraform"],
  "Linux": ["linux", "unix"],
  "Git": ["git", "github", "gitlab", "version control"],

  // Data / AI
  "Machine Learning": ["machine learning", "ml"],
  "Deep Learning": ["deep learning"],
  "TensorFlow": ["tensorflow"],
  "PyTorch": ["pytorch"],
  "Pandas": ["pandas"],
  "NumPy": ["numpy"],
  "scikit-learn": ["scikit-learn", "sklearn", "scikit learn"],
  "NLP": ["nlp", "natural language processing"],
  "Data Analysis": ["data analysis", "data analytics"],
  "Data Visualization": ["data visualization", "data viz"],
  "Power BI": ["power bi", "powerbi"],
  "Tableau": ["tableau"],
  "Excel": ["excel", "microsoft excel", "advanced excel"],
  "Statistics": ["statistics", "statistical analysis"],
  "Big Data": ["big data"],
  "Spark": ["apache spark", "pyspark", "spark"],
  "Hadoop": ["hadoop"],
  "ETL": ["etl"],

  // Business / PM / soft
  "Agile": ["agile"],
  "Scrum": ["scrum"],
  "Project Management": ["project management"],
  "Jira": ["jira"],
  "Stakeholder Management": ["stakeholder management", "stakeholder"],
  "Communication": ["communication", "communication skills"],
  "Leadership": ["leadership", "team lead", "team leadership"],
  "Problem Solving": ["problem solving", "problem-solving"],
  "Teamwork": ["teamwork", "collaboration", "team player"],
  "Time Management": ["time management"],
  "Business Analysis": ["business analysis", "business analyst"],
  "Product Management": ["product management"],

  // Design / marketing
  "Figma": ["figma"],
  "Adobe XD": ["adobe xd"],
  "Photoshop": ["photoshop"],
  "UI/UX": ["ui/ux", "ui ux", "ux design", "ui design", "user experience"],
  "SEO": ["seo", "search engine optimization"],
  "Google Analytics": ["google analytics"],
  "Content Writing": ["content writing", "copywriting"],
  "Digital Marketing": ["digital marketing"],

  // Testing
  "Unit Testing": ["unit testing", "unit test"],
  "Selenium": ["selenium"],
  "Jest": ["jest"],
  "Cypress": ["cypress"],
  "QA": ["quality assurance", "qa testing"],

  // CS fundamentals
  "Data Structures": ["data structures"],
  "Algorithms": ["algorithms"],
  "System Design": ["system design"],
  "Object-Oriented Programming": ["object-oriented", "object oriented", "oop"],

  // DevOps / Cloud / Infra
  "Terraform": ["terraform"],
  "Ansible": ["ansible"],
  "Helm": ["helm"],
  "Prometheus": ["prometheus"],
  "Grafana": ["grafana"],
  "Cloud Monitoring": ["cloud monitoring", "observability"],
  "Snowflake": ["snowflake"],
  "Databricks": ["databricks"],
  "Airflow": ["airflow", "apache airflow"],
  "Networking": ["tcp/ip", "network administration", "computer networking"],

  // Cybersecurity
  "Cybersecurity": ["cybersecurity", "cyber security", "information security", "infosec"],
  "SIEM": ["siem", "splunk"],
  "Penetration Testing": ["penetration testing", "pen testing", "ethical hacking"],
  "Vulnerability Assessment": ["vulnerability assessment", "vulnerability management"],
  "Firewalls": ["firewall", "firewalls"],
  "Incident Response": ["incident response"],
  "Network Security": ["network security"],
  "Threat Intelligence": ["threat intelligence", "threat hunting"],

  // Finance
  "Financial Modeling": ["financial modeling", "financial modelling"],
  "Valuation": ["valuation", "dcf"],
  "Forecasting": ["forecasting", "financial forecasting"],
  "Financial Reporting": ["financial reporting"],
  "Budgeting": ["budgeting", "budget management"],
  "Variance Analysis": ["variance analysis"],
  "Risk Management": ["risk management"],

  // Accounting
  "Accounting": ["accounting", "gaap", "ifrs"],
  "Accounts Payable": ["accounts payable"],
  "Accounts Receivable": ["accounts receivable"],
  "Reconciliation": ["reconciliation", "account reconciliation"],
  "QuickBooks": ["quickbooks"],
  "Auditing": ["auditing", "audit"],
  "Taxation": ["taxation", "tax preparation"],
  "Bookkeeping": ["bookkeeping"],

  // Marketing
  "SEM": ["sem", "paid search", "ppc"],
  "Google Ads": ["google ads", "adwords"],
  "Content Marketing": ["content marketing"],
  "Social Media Marketing": ["social media marketing", "social media"],
  "Email Marketing": ["email marketing"],
  "Brand Management": ["brand management", "branding"],
  "Marketing Strategy": ["marketing strategy"],

  // Sales
  "Sales": ["sales"],
  "Lead Generation": ["lead generation", "lead gen"],
  "CRM": ["crm", "customer relationship management"],
  "Salesforce": ["salesforce"],
  "Negotiation": ["negotiation"],
  "Account Management": ["account management"],
  "Cold Calling": ["cold calling"],

  // Human Resources
  "Recruiting": ["recruiting", "recruitment"],
  "Talent Acquisition": ["talent acquisition"],
  "Onboarding": ["onboarding"],
  "Employee Relations": ["employee relations"],
  "HRIS": ["hris", "workday"],
  "Performance Management": ["performance management"],
  "Payroll": ["payroll"],

  // Operations / Supply Chain
  "Operations Management": ["operations management"],
  "Process Improvement": ["process improvement", "continuous improvement"],
  "Six Sigma": ["six sigma"],
  "Lean Manufacturing": ["lean manufacturing", "lean"],
  "ERP": ["erp", "sap"],
  "Supply Chain Management": ["supply chain"],
  "Logistics": ["logistics"],
  "Inventory Management": ["inventory management"],
  "Procurement": ["procurement", "sourcing"],
  "Demand Planning": ["demand planning"],

  // Product / UX
  "Roadmapping": ["roadmap", "roadmapping", "product roadmap"],
  "User Stories": ["user stories"],
  "A/B Testing": ["a/b testing", "ab testing", "split testing"],
  "Wireframing": ["wireframing", "wireframe"],
  "Prototyping": ["prototyping", "prototype"],
  "User Research": ["user research"],
  "Design Systems": ["design system", "design systems"],
  "Usability Testing": ["usability testing"],

  // Healthcare
  "Patient Care": ["patient care"],
  "EMR": ["emr", "ehr", "electronic medical records"],
  "HIPAA": ["hipaa"],
  "Clinical Research": ["clinical research"],
  "Medical Coding": ["medical coding", "icd-10", "cpt"],
  "Nursing": ["nursing", "registered nurse"],

  // Education
  "Curriculum Development": ["curriculum development", "curriculum design"],
  "Lesson Planning": ["lesson planning"],
  "Classroom Management": ["classroom management"],
  "Student Assessment": ["student assessment", "grading"],
  "E-Learning": ["e-learning", "online teaching"],

  // Legal
  "Litigation": ["litigation"],
  "Contract Law": ["contract law"],
  "Legal Research": ["legal research"],
  "Regulatory Compliance": ["regulatory compliance", "compliance"],
  "Due Diligence": ["due diligence"],
  "Contract Negotiation": ["contract negotiation"],

  // Research
  "Research": ["research"],
  "Quantitative Research": ["quantitative research", "quantitative analysis"],
  "Qualitative Research": ["qualitative research"],
  "Literature Review": ["literature review"],
  "Experimental Design": ["experimental design"],

  // Pharmaceutical
  "Clinical Trials": ["clinical trials"],
  "GMP": ["gmp", "good manufacturing practice"],
  "Regulatory Affairs": ["regulatory affairs"],
  "Pharmacovigilance": ["pharmacovigilance"],
  "Quality Control": ["quality control", "qc"],
  "Drug Development": ["drug development"],

  // Consulting / Business
  "Management Consulting": ["management consulting", "consulting"],
  "Business Strategy": ["business strategy", "strategic planning"],
  "Change Management": ["change management"],
  "Requirements Gathering": ["requirements gathering", "requirement analysis"],
  "Presentation Skills": ["presentation skills", "presentations"],
  "Customer Service": ["customer service"],
  "Critical Thinking": ["critical thinking"],

  // MBA / business analytics (campus placements)
  "Pivot Tables": ["pivot table", "pivot tables"],
  "VLOOKUP": ["vlookup", "xlookup", "index match"],
  "Google Sheets": ["google sheets"],
  "MIS Reporting": ["mis reporting", "mis reports", "mis"],
  "KPI Tracking": ["kpi tracking", "kpi dashboard", "kpis"],
  "Hypothesis Testing": ["hypothesis testing", "t-test", "anova", "chi-square"],
  "Regression Analysis": ["regression analysis", "linear regression", "regression"],
  "SPSS": ["spss"],
  "Survey Design": ["survey design", "questionnaire design", "primary research", "primary data"],
  "Market Research": ["market research", "market analysis"],
  "Consumer Insights": ["consumer insights", "customer insights", "consumer behaviour", "consumer behavior"],
  "Marketing Analytics": ["marketing analytics", "campaign analytics"],
  "Business Development": ["business development"],
  "Go-to-Market": ["go-to-market", "go to market", "gtm"],
  "Pricing Strategy": ["pricing strategy", "pricing analysis"],
  "Equity Research": ["equity research"],
  "Investment Banking": ["investment banking", "m&a", "mergers and acquisitions"],
  "Ratio Analysis": ["ratio analysis", "financial statement analysis"],
  "Credit Analysis": ["credit analysis", "credit appraisal", "credit risk"],
  "Process Optimization": ["process optimization", "process optimisation"],
  "Workforce Analytics": ["people analytics", "hr analytics", "workforce analytics"]
};

const STOPWORDS = new Set(("a an the and or but if then else for of to in on at by with from as is are was were be been being this that these those it its our your their we you they he she i me my will would can could should may might must do does did not no yes have has had into over under about above below up down out off again further once here there all any both each few more most other some such only own same so than too very just also able role work experience job team company candidate looking strong good great excellent ability years year etc using use used new across within per via including include includes well plus required preferred responsibilities requirements qualifications skills skill knowledge understanding").split(" "));

const SAMPLE_RESUME = `Aditi Sharma
Data Analyst | Bangalore, India
aditi.sharma@email.com | linkedin.com/in/aditisharma

SUMMARY
Detail-oriented Data Analyst with 3 years of experience turning raw data into clear, actionable insights. Skilled in SQL, Python, and Excel.

SKILLS
SQL, Python, Excel, Power BI, Pandas, NumPy, Data Analysis, Statistics, Communication

EXPERIENCE
Data Analyst — BrightRetail Pvt Ltd (2022 - Present)
- Built SQL queries and Excel dashboards to track sales across 40 stores.
- Automated weekly reporting with Python, reducing manual work by 6 hours/week.
- Analyzed customer data to support marketing decisions.

Junior Analyst — DataNest Solutions (2021 - 2022)
- Cleaned and prepared datasets using Pandas and NumPy.
- Created visualizations in Power BI for management reviews.

EDUCATION
B.Sc. in Statistics — Bangalore University (2018 - 2021)

PROJECTS
Sales Trends Dashboard — Power BI report visualizing 2 years of regional sales data.`;

const SAMPLE_JD = `Job Title: Data Analyst

We are hiring a Data Analyst to join our analytics team. The ideal candidate will transform data into insights that drive business decisions.

Required Skills:
- Strong proficiency in SQL and Python
- Experience with Tableau for data visualization and dashboard development
- Solid understanding of Statistics and Data Analysis
- Advanced Excel skills
- Experience building ETL pipelines

Preferred Skills:
- Familiarity with Machine Learning concepts
- Experience with AWS or cloud data warehouses
- Knowledge of Power BI

Responsibilities:
- Design dashboards in Tableau to communicate KPIs to stakeholders
- Write complex SQL queries and build ETL processes
- Partner with stakeholders to define metrics and reporting
- Apply statistical analysis to identify trends

Soft Skills:
- Excellent communication and stakeholder management
- Strong problem solving and teamwork`;
