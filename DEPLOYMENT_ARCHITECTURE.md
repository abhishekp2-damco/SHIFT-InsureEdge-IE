# InsureEdge Deployment Architecture

**Complete Guide to Development, Staging, and Production Deployment**

_Updated 12-Dec-2026 for the SQL Server migration. The app database is SQL Server 2022; production hosting, the SQL Server tier, backups and HA are not yet decided._

---

## 1. Development Environment

### Local Setup

**Prerequisites:**
- .NET 8.0 SDK or later
- SQL Server 2022 (Developer edition in Docker, or Express/Developer installed locally)
- SqlPackage (`dotnet tool install -g microsoft.sqlpackage`) and PowerShell (the setup scripts are `.ps1`)
- Node.js 20 (the CI version) and npm
- Git
- Visual Studio Code or Visual Studio

### Database Setup

The app uses three SQL Server databases (details in `database/mssql-mirror/README.md`):

| Database | What it is |
|---|---|
| `InsureEdge_DEV` | Exact structural copy of the legacy OutSystems business database. Never altered. |
| `InsureEdge_System_DEV` | Exact copy of the OutSystems system database (users, groups, screens, countries, states). Never altered. |
| `InsureEdge_App_DEV` | The only database the API connects to: a synonym for every legacy table/view, the app-only tables and the `<Table>_App` companion tables. |

The schema is **not** managed by EF Core migrations. It comes from the numbered, re-runnable T-SQL scripts in
`database/mssql-app/*.sql`. The old PostgreSQL scripts and EF migrations are archived in `docs/archive/postgresql/`
for reference only; never run them.

#### Option 1: Local SQL Server install

Install SQL Server 2022 Express or Developer and set `LOCAL_SQL_SERVER=.\SQLEXPRESS` (or `localhost`) in
`database/mssql-mirror/.env.mssql`.

#### Option 2: Docker SQL Server

`database/mssql-mirror/docker-compose.yml` runs SQL Server 2022 Developer edition with the legacy server's collation:

```yaml
services:
  mssql:
    image: mcr.microsoft.com/mssql/server:2022-latest
    container_name: insureedge-mssql
    environment:
      ACCEPT_EULA: "Y"
      MSSQL_PID: "Developer"
      MSSQL_COLLATION: "SQL_Latin1_General_CP1_CI_AS"
      MSSQL_SA_PASSWORD: "${LOCAL_SQL_PASSWORD:?Set LOCAL_SQL_PASSWORD in .env.mssql}"
    ports:
      - "14330:1433"
    volumes:
      - insureedge-mssql-data:/var/opt/mssql
```

```bash
cd database/mssql-mirror
docker compose --env-file .env.mssql up -d
```

#### Build the databases

```powershell
cd database/mssql-mirror
copy .env.mssql.example .env.mssql        # fill in your own local SQL login (git-ignored)
powershell -File setup-local-sqlserver.ps1  # publishes both mirrors, builds InsureEdge_App_DEV, seeds, verifies
```

`copy-server-data.ps1` optionally replaces the local rows with all rows from the legacy OutSystems DEV server
(read-only). See the README for details.

### Backend Setup

```bash
cd Backend

# Create .env from the template (see Backend/.env.example for all settings)
cat > .env << EOF
ASPNETCORE_ENVIRONMENT=Development
# SQL Server app database, ADO.NET format. Docker: Server=localhost,14330
DATABASE_URL=Server=.\SQLEXPRESS;Database=InsureEdge_App_DEV;User ID=<your login>;Password=<yours>;TrustServerCertificate=True
# Optional: separate PostGIS server for the Rater's RPS raster lookup. Blank = 0 surcharge.
ConnectionStrings__RpsRaster=
PLUMSAIL_PROCESS_ID=REPLACE_WITH_ID
PLUMSAIL_USER_ID=REPLACE_WITH_ID
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=noreply@example.com
SMTP_PASSWORD=your_app_password
EOF

# Restore and run (no EF migrations: the schema comes from database/mssql-app)
dotnet restore InsureEdge.sln
cd src/InsureEdge.API
dotnet run --urls http://localhost:5000
```

**API runs on:** `http://localhost:5000`

### Frontend Setup

```bash
cd Frontend

# Install dependencies
npm install

# Optional: Google Maps key for address search (see Frontend/.env.example)
cat > .env.local << EOF
VITE_GOOGLE_MAPS_API_KEY=
EOF

# Run dev server (Vite proxies /api to http://localhost:5000; override with VITE_API_PROXY)
npm run dev
```

**Frontend runs on:** `http://localhost:3000`

### Testing Development Build

```bash
# Open browser
open http://localhost:3000

# Login with a shared test login (loaded by database/mssql-app/009_dev_test_data.sql)
Email: admin@insureedge.local
Password: (get it from the team; only the hash is in git)

# Test API directly (needs the auth cookie from a login)
curl -X GET http://localhost:5000/api/claims
```

---

## 2. Docker Containerization

### Backend Dockerfile

`Backend/Dockerfile` (build context: `Backend/`):

```dockerfile
FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src

COPY InsureEdge.sln ./
COPY src/InsureEdge.API/InsureEdge.API.csproj src/InsureEdge.API/
COPY src/InsureEdge.Application/InsureEdge.Application.csproj src/InsureEdge.Application/
COPY src/InsureEdge.Domain/InsureEdge.Domain.csproj src/InsureEdge.Domain/
COPY src/InsureEdge.Infrastructure/InsureEdge.Infrastructure.csproj src/InsureEdge.Infrastructure/
COPY tests/InsureEdge.UnitTests/InsureEdge.UnitTests.csproj tests/InsureEdge.UnitTests/
RUN dotnet restore InsureEdge.sln

COPY src/ src/
COPY tests/ tests/
RUN dotnet publish src/InsureEdge.API/InsureEdge.API.csproj -c Release -o /app/publish --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS runtime
WORKDIR /app
ENV ASPNETCORE_URLS=http://0.0.0.0:10000
COPY --from=build /app/publish .
EXPOSE 10000
ENTRYPOINT ["dotnet", "InsureEdge.API.dll"]
```

The image contains no database. Pass `DATABASE_URL` (SQL Server, ADO.NET format) at run time, pointing at a
server reachable from the container (for the local Docker SQL Server: `Server=host.docker.internal,14330;...`).

### Frontend Dockerfile

Not in the repository; example only.

```dockerfile
# Stage 1: Build
FROM node:20 AS build
WORKDIR /app

COPY Frontend/package*.json ./
RUN npm ci

COPY Frontend .
ARG VITE_API_BASE_URL=http://api:5114/api
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
RUN npm run build

# Stage 2: Serve
FROM nginx:latest
COPY --from=build /app/dist /usr/share/nginx/html

COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
```

### nginx.conf

```nginx
server {
    listen 80;
    server_name _;

    root /usr/share/nginx/html;
    index index.html;

    # SPA routing: always serve index.html for non-static routes
    location / {
        try_files $uri $uri/ /index.html;
    }

    # API proxy
    location /api {
        proxy_pass http://api:5114/api;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # Static assets with caching
    location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2|ttf|eot)$ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
}
```

### docker-compose.yml (Development)

The only compose file in the repository is `database/mssql-mirror/docker-compose.yml`, which runs the local
SQL Server 2022 (see section 1). The API and frontend run on the host with `dotnet run` and `npm run dev`.

### Run with Docker Compose

```bash
cd database/mssql-mirror

# Start SQL Server (data survives restarts in the insureedge-mssql-data volume)
docker compose --env-file .env.mssql up -d

# View logs
docker compose logs -f mssql

# Stop
docker compose down
```

---

## 3. Production Deployment

> **Not yet decided:** production hosting, the SQL Server tier/edition, backups, HA and scaling. The diagram and the
> Kubernetes/registry examples below are illustrative only. What is fixed: the app database is SQL Server 2022 and
> its schema comes from the `database/mssql-app` scripts.

### Architecture Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                    CDN / Load Balancer                       │
│                  (TLS Termination, DDoS)                     │
└─────────────────────────────────────────────────────────────┘
                    ↓                      ↓
        ┌──────────────────┐    ┌──────────────────┐
        │  Frontend 1      │    │  Frontend 2      │
        │  (React/Nginx)   │    │  (React/Nginx)   │
        │  Static Assets   │    │  Static Assets   │
        └──────────────────┘    └──────────────────┘
                    ↓                      ↓
        ┌──────────────────┐    ┌──────────────────┐
        │  API Server 1    │    │  API Server 2    │
        │  (ASP.NET Core)  │    │  (ASP.NET Core)  │
        │  Port 5114       │    │  Port 5114       │
        └──────────────────┘    └──────────────────┘
                    ↓                      ↓
        ┌──────────────────────────────────────────┐
        │     SQL Server 2022                      │
        │  App database (InsureEdge_App_DEV)       │
        │   + legacy databases reached through     │
        │     synonyms (same instance)             │
        │  Tier, HA and backups: not yet decided   │
        └──────────────────────────────────────────┘
                    ↓ (optional, Rater only)
        ┌──────────────────────────────────────────┐
        │  PostGIS server: RPS raster lookup       │
        │  (ConnectionStrings__RpsRaster)          │
        └──────────────────────────────────────────┘
                    ↓                      ↓
        ┌──────────────────┐    ┌──────────────────┐
        │  Email Service   │    │  Plumsail API    │
        │  (SMTP)          │    │  (Document Gen)  │
        └──────────────────┘    └──────────────────┘
```

### Deployment Steps

#### Step 1: Prepare Infrastructure

```bash
# Create Azure/AWS resources
# - Kubernetes cluster (or App Service/ECS)
# - SQL Server 2022 for the app database (tier/hosting not yet decided)
# - Optional PostGIS server for the Rater's RPS raster (ConnectionStrings__RpsRaster)
# - Load balancer
# - CDN
# - S3/Blob storage for backups
```

#### Step 2: Build Images

```bash
# Build Docker images
docker build -t insureedge-api:v1.0.0 -f Backend/Dockerfile .
docker build -t insureedge-frontend:v1.0.0 -f Frontend/Dockerfile .

# Push to registry
docker tag insureedge-api:v1.0.0 myregistry.azurecr.io/insureedge-api:v1.0.0
docker tag insureedge-frontend:v1.0.0 myregistry.azurecr.io/insureedge-frontend:v1.0.0

docker push myregistry.azurecr.io/insureedge-api:v1.0.0
docker push myregistry.azurecr.io/insureedge-frontend:v1.0.0
```

#### Step 3: Configure Environment Variables

```bash
# Create production .env
export DATABASE_URL="Server=<sql-server-host>;Database=<app database>;User ID=<login>;Password=<secret>;Encrypt=True"
export ConnectionStrings__RpsRaster=<PostGIS connection string, optional>
export ASPNETCORE_ENVIRONMENT=Production
export PLUMSAIL_PROCESS_ID=<production-id>
export PLUMSAIL_USER_ID=<production-id>
export SMTP_HOST=smtp.office365.com
export SMTP_PORT=587
export SMTP_USER=noreply@insureedge.com
export SMTP_PASSWORD=<secure-password>
export CORS_ORIGINS=https://app.insureedge.com
```

#### Step 4: Database Scripts

There are no EF Core migrations. Run the numbered T-SQL scripts in `database/mssql-app` in order against the app
database (they are re-runnable and change only the app database). For the current Go-Live release
(`GOLIVE_OPEN_ISSUES.md`, section 4):

```bash
# 015, 016, 017 (WP-0), 020 (WP-1), 030 (WP-2), 040 (WP-3), 050 (WP-4)
for f in 015 016 017 020 030 040 050; do
  sqlcmd -S <server> -d <app database> -U <login> -P <secret> -C -b -i database/mssql-app/${f}_*.sql
done
```

Then set the Go-Live settings (`POLICY_EMAIL_MODE`, `STATIC_DOCUMENTS_PATH`, `JOBS__<NAME>__*`, `CORS_ORIGINS`;
see `Backend/.env.example`) and load the data rows listed in `GOLIVE_OPEN_ISSUES.md` section 1. A new QA or
production app database also needs the app lookup rows (for example the `PolicyTransactionType` row `Bound`),
which `009_dev_test_data.sql` loads only for local databases. The report catalogue
(`Backend/src/InsureEdge.API/Database/005_report_catalog_seed.sql`) is re-applied by the API at startup.

#### Step 5: Deploy to Kubernetes

```yaml
# kubernetes/api-deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: insureedge-api
spec:
  replicas: 3
  selector:
    matchLabels:
      app: insureedge-api
  template:
    metadata:
      labels:
        app: insureedge-api
    spec:
      containers:
      - name: api
        image: myregistry.azurecr.io/insureedge-api:v1.0.0
        ports:
        - containerPort: 5114
        env:
        - name: DATABASE_URL
          valueFrom:
            secretKeyRef:
              name: insureedge-secrets
              key: database-url
        - name: ASPNETCORE_ENVIRONMENT
          value: "Production"
        - name: PLUMSAIL_PROCESS_ID
          valueFrom:
            secretKeyRef:
              name: insureedge-secrets
              key: plumsail-process-id
        livenessProbe:
          httpGet:
            path: /health
            port: 5114
          initialDelaySeconds: 40
          periodSeconds: 30
        readinessProbe:
          httpGet:
            path: /ready
            port: 5114
          initialDelaySeconds: 10
          periodSeconds: 10
        resources:
          requests:
            memory: "256Mi"
            cpu: "250m"
          limits:
            memory: "512Mi"
            cpu: "500m"

---
apiVersion: v1
kind: Service
metadata:
  name: insureedge-api
spec:
  selector:
    app: insureedge-api
  ports:
  - protocol: TCP
    port: 5114
    targetPort: 5114
  type: ClusterIP
```

```bash
# Deploy
kubectl apply -f kubernetes/api-deployment.yaml
kubectl apply -f kubernetes/frontend-deployment.yaml

# Monitor rollout
kubectl rollout status deployment/insureedge-api
```

#### Step 6: Configure Ingress

```yaml
# kubernetes/ingress.yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: insureedge-ingress
  annotations:
    cert-manager.io/cluster-issuer: "letsencrypt-prod"
    nginx.ingress.kubernetes.io/ssl-redirect: "true"
spec:
  ingressClassName: nginx
  tls:
  - hosts:
    - app.insureedge.com
    secretName: insureedge-tls
  rules:
  - host: app.insureedge.com
    http:
      paths:
      - path: /api
        pathType: Prefix
        backend:
          service:
            name: insureedge-api
            port:
              number: 5114
      - path: /
        pathType: Prefix
        backend:
          service:
            name: insureedge-frontend
            port:
              number: 80
```

```bash
kubectl apply -f kubernetes/ingress.yaml
```

### Database Backup & Recovery

Not yet decided for the SQL Server app database (no backup schedule, HA setup or recovery target is chosen yet).
The legacy OutSystems database server stays the system of record that the local databases mirror.

---

## 4. Monitoring & Logging

### Application Monitoring

```csharp
// Health check endpoints
app.MapGet("/health", () => "Healthy")
   .WithName("Health")
   .WithOpenApi();

app.MapGet("/ready", async (InsureEdgeDbContext db) =>
{
    try
    {
        await db.Database.ExecuteSqlAsync($"SELECT 1");
        return Results.Ok("Ready");
    }
    catch
    {
        return Results.StatusCode(503);
    }
})
.WithName("Readiness")
.WithOpenApi();
```

### Logging Configuration

```csharp
// appsettings.Production.json
{
  "Logging": {
    "LogLevel": {
      "Default": "Information",
      "Microsoft": "Warning",
      "Microsoft.EntityFrameworkCore": "Information"
    },
    "Console": {
      "IncludeScopes": true
    }
  }
}
```

### Metrics & Alerts

**Azure Application Insights:**
```csharp
builder.Services.AddApplicationInsightsTelemetry();

// Log custom events
var telemetry = app.Services.GetRequiredService<TelemetryClient>();
telemetry.TrackEvent("PolicyCreated", new { policyId = 456 });
telemetry.TrackEvent("ClaimApproved", new { claimId = 123, amount = 50000 });
```

**Alerts:**
- 5xx error rate > 1%
- API response time > 2 seconds
- Database connection pool exhaustion
- Disk space < 10%

---

## 5. Scaling Considerations

### Horizontal Scaling

**API Servers:**
```
Load Balancer
  ├─ API Server 1 (CPU: 30%)
  ├─ API Server 2 (CPU: 35%)
  └─ API Server 3 (CPU: 40%) ← Scale up when > 80%
```

**Auto-Scaling Policy:**
- Scale up when CPU > 80% for 5 minutes
- Scale down when CPU < 30% for 10 minutes
- Min replicas: 2, Max replicas: 10

### Database Scaling

**Read Replicas:** not yet decided. The API uses a single SQL Server connection (`DATABASE_URL`,
`UseSqlServer`) and has no read-replica code.

**Connection Pooling:**
- Min pool size: 5
- Max pool size: 30
- Connection lifetime: 30 minutes

---

## 6. Security in Production

### HTTPS/TLS

```
Certificate: Let's Encrypt (free, auto-renewing)
TLS Version: 1.2+
Cipher Suites: Only strong ciphers
HSTS: max-age=31536000 (force HTTPS for 1 year)
```

### Secret Management

```bash
# Use managed secrets (not in code)
export DATABASE_URL=$(kubectl get secret insureedge-secrets -o jsonpath='{.data.database-url}' | base64 -d)
export PLUMSAIL_USER_ID=$(kubectl get secret insureedge-secrets -o jsonpath='{.data.plumsail-user-id}' | base64 -d)
```

### Environment Variables (Production)

```
DATABASE_URL: SQL Server connection string (ADO.NET format, from secrets)
ConnectionStrings__RpsRaster: PostGIS connection string (optional, Rater only)
ASPNETCORE_ENVIRONMENT: Production
ASPNETCORE_URLS: http://0.0.0.0:10000 (set in Backend/Dockerfile)
PLUMSAIL_PROCESS_ID: actual-process-id
PLUMSAIL_USER_ID: actual-user-id
SMTP_HOST: smtp.office365.com
SMTP_PORT: 587
SMTP_USER: production-email@insureedge.com
SMTP_PASSWORD: (from secrets)
CORS_ORIGINS: https://app.insureedge.com
```

---

## 7. CI/CD Pipeline (GitHub Actions)

`.github/workflows/deploy.yml` ("InsureEdge CI") is started by hand (`workflow_dispatch`) and runs on a
self-hosted runner. It builds, tests and publishes; it does not deploy, build Docker images or touch a database.

```yaml
name: InsureEdge CI

on:
  workflow_dispatch:

permissions:
  contents: read

jobs:
  build:
    runs-on: self-hosted
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4        # Node 20, npm cache from Frontend/package-lock.json
      - run: npm ci                        # working-directory: Frontend
      - run: npm test                      # frontend tests
      - run: npm run build                 # env: VITE_GOOGLE_MAPS_API_KEY from the repository secret
      - uses: actions/setup-dotnet@v4      # 8.0.x
      - run: dotnet restore Backend/InsureEdge.sln
      - run: dotnet test Backend/InsureEdge.sln --no-restore      # backend unit tests (no database needed)
      - run: dotnet publish Backend/src/InsureEdge.API/InsureEdge.API.csproj --configuration Release --output "${{ runner.temp }}/InsureEdge-api"
```

Database scripts are run separately at deploy time (section 3, step 4).

---

## Conclusion

InsureEdge deployment architecture provides:

✅ **Automated Setup** via Docker Compose for development  
✅ **Production Ready** with Kubernetes orchestration  
✅ **SQL Server 2022** app database with scripted schema (`database/mssql-app`)  
✅ **Secure Credentials** via secrets management  
✅ **Monitoring** with health checks & alerts  
✅ **Scalability** with auto-scaling policies  
⏳ **Backup, HA & hosting** not yet decided  
✅ **CI** with GitHub Actions (manual build, test, publish)  

