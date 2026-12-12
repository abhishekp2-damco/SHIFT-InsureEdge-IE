// AI_GENERATED | HUMAN_VALIDATION_REQUIRED
// ADR-002: Cookie auth (HttpOnly, SameSite=Strict). Database: SQL Server (see database/mssql-mirror/README.md).
// ADR-007: MailKit SMTP from env vars. ADR-009: PermissionContext via /api/auth/me/permissions.
// ADR-010: ICurrentTenantService scoped per request.
using InsureEdge.Application.Interfaces;
using InsureEdge.Application.Services;
using InsureEdge.Infrastructure.BackgroundJobs;
using InsureEdge.Infrastructure.Data;
using InsureEdge.Infrastructure.Email;
using InsureEdge.Infrastructure.Identity;
using InsureEdge.Infrastructure.Repositories;
using InsureEdge.Infrastructure.Services;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.EntityFrameworkCore;

// Load .env BEFORE CreateBuilder: the environment-variables configuration provider
// snapshots process env vars during CreateBuilder, so later loads are invisible to
// IConfiguration. TraversePath: the .env lives at Backend/.env, two levels above the
// API project, so search upward instead of requiring an exact cwd.
DotNetEnv.Env.TraversePath().Load();

var builder = WebApplication.CreateBuilder(args);

// This API is run as a normal local process, not as a Windows service. Register
// only non-privileged providers explicitly: the Windows Event Log provider can
// throw AccessDenied while handling a different application error and mask the
// real API response.
builder.Logging.ClearProviders();
builder.Logging.AddConfiguration(builder.Configuration.GetSection("Logging"));
builder.Logging.AddConsole();
builder.Logging.AddDebug();

// Allow Dapper to map snake_case column names to PascalCase C# properties
Dapper.DefaultTypeMap.MatchNamesWithUnderscores = true;

// Dapper has no built-in DateOnly support (System.NotSupportedException on parameters) —
// register handlers so raw-SQL controllers (UsersController, AuthController.UpdateMyProfile)
// can bind DateOnly?/DateOnly request fields directly.
Dapper.SqlMapper.AddTypeHandler(new InsureEdge.API.DateOnlyTypeHandler());
Dapper.SqlMapper.AddTypeHandler(new InsureEdge.API.NullableDateOnlyTypeHandler());

// Allow Npgsql to map PostgreSQL date/timestamptz to DateTime (legacy behaviour)
AppContext.SetSwitch("Npgsql.EnableLegacyTimestampBehavior", true);

// --- Database ---
// SQL Server: the app connects to InsureEdge_App_DEV, which holds the app-only and companion tables plus
// synonyms for every table in the mirrored InsureEdge_DEV / InsureEdge_System_DEV databases
// (see database/mssql-app and LegacyModelMapping.g.cs).
builder.Services.AddDbContext<InsureEdgeDbContext>(opts =>
    opts.UseSqlServer(builder.Configuration.GetConnectionString("DefaultConnection")
            ?? builder.Configuration["DATABASE_URL"]
            ?? throw new InvalidOperationException("No connection string configured."))
        .AddInterceptors(new LegacyRequiredDefaultsInterceptor(), new LegacyLengthGuardInterceptor()));

// --- Auth (Cookie / ADR-002) ---
builder.Services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
    .AddCookie(opts =>
    {
        opts.Cookie.HttpOnly = true;
        opts.Cookie.SameSite = SameSiteMode.Strict;
        opts.Cookie.SecurePolicy = CookieSecurePolicy.SameAsRequest;
        opts.Cookie.Name = "insuredge_auth";
        opts.ExpireTimeSpan = TimeSpan.FromHours(8);
        opts.SlidingExpiration = true;
        opts.Events.OnRedirectToLogin = ctx =>
        {
            ctx.Response.StatusCode = 401;
            return Task.CompletedTask;
        };
        opts.Events.OnRedirectToAccessDenied = ctx =>
        {
            ctx.Response.StatusCode = 403;
            return Task.CompletedTask;
        };
    });

builder.Services.AddAuthorization();
builder.Services.AddScoped<InsureEdge.API.Services.ProducerDraftIds>();
builder.Services.AddHttpContextAccessor();

// --- Application Services ---
builder.Services.AddScoped<GroupService>();
builder.Services.AddScoped<PasswordResetService>();
builder.Services.AddScoped<ClaimService>();
builder.Services.AddScoped<AdjusterService>();
builder.Services.AddScoped<InsureEdge.Infrastructure.Services.WorksheetService>();
builder.Services.AddScoped<InsureEdge.Application.Services.ClientService>();
builder.Services.AddScoped<PayeeService>();
builder.Services.AddScoped<ConfigurationService>();
builder.Services.AddScoped<LetterTemplateService>();
builder.Services.AddScoped<InsureEdge.Application.Services.TaskService>();
builder.Services.AddScoped<InsureEdge.Application.Services.ClaimLetterService>();
builder.Services.AddScoped<PolicyQuoteService>();
builder.Services.AddScoped<InsureEdge.Infrastructure.Services.RenewalQuoteService>();
builder.Services.AddScoped<InsureEdge.Infrastructure.Services.RenewalNoticeService>();
builder.Services.AddScoped<SubmissionService>();
builder.Services.AddScoped<RatingService>();
builder.Services.AddScoped<BulkUploadService>();
builder.Services.AddScoped<InsureEdge.Infrastructure.Services.IntermediaryService>();
builder.Services.AddScoped<InsureEdge.Infrastructure.Services.ProducerService>();
builder.Services.AddScoped<InsureEdge.Infrastructure.Services.IntermediaryScreenPermissionService>();
builder.Services.AddScoped<IDashboardService, DashboardService>();
builder.Services.AddScoped<IReportManagementService, ReportManagementService>();

// Tranzpay hosted policy payments and pending-transaction reconciliation.
builder.Services.AddHttpClient("tranzpay", c => c.Timeout = TimeSpan.FromSeconds(60));
builder.Services.AddScoped<ITranzpayClient, TranzpayClient>();
builder.Services.AddScoped<TranzpayPaymentService>();
builder.Services.AddScoped<TranzpayReconciliationJob>();
builder.Services.AddHostedService<TranzpayReconciliationHostedService>();

// --- Background Jobs (Timer equivalent to OutSystems BPT) ---
builder.Services.AddScoped<AutoRenewalTimerJob>();
builder.Services.AddHostedService<AutoRenewalHostedService>();
// Go-Live WP-0 daily jobs: off unless JOBS__<NAME>__ENABLED=true; run now via POST /api/admin/jobs/{name}/run.
builder.Services.AddDailyJob<HeartbeatJob>(HeartbeatJob.JobName);
builder.Services.AddDailyJob<DoNotRenewNoticeJob>(DoNotRenewNoticeJob.JobName); // Go-Live WP-3, SOTP-330
builder.Services.AddDailyJob<PendingCancellationJob>(PendingCancellationJob.JobName); // Go-Live WP-4, SOTP-345
builder.Services.AddDailyJob<PendingCancellationReinstateJob>(PendingCancellationReinstateJob.JobName); // Go-Live WP-4, SOTP-367

// DisburseCloud: monthly intermediary commission payout (ported from OutSystems
// IntermediaryCommissionDisburseCloud). See docs/archive/postgresql/db/042_intermediary_disbursement.sql (PostgreSQL reference).
builder.Services.AddHttpClient("disbursecloud", c => c.Timeout = TimeSpan.FromSeconds(60));
builder.Services.AddScoped<InsureEdge.Application.Interfaces.IDisburseCloudClient, InsureEdge.Infrastructure.Services.DisburseCloudClient>();
builder.Services.AddScoped<InsureEdge.Infrastructure.BackgroundJobs.IntermediaryCommissionDisburseTimerJob>();
builder.Services.AddScoped<InsureEdge.Infrastructure.BackgroundJobs.IIntermediaryCommissionDisburseTimerJob>(
    services => services.GetRequiredService<InsureEdge.Infrastructure.BackgroundJobs.IntermediaryCommissionDisburseTimerJob>());
builder.Services.AddHostedService<InsureEdge.Infrastructure.BackgroundJobs.IntermediaryCommissionDisburseHostedService>();
builder.Services.AddHostedService<InsureEdge.Infrastructure.BackgroundJobs.ReportScheduleHostedService>();

// LenderDock: mortgagee bill/coverage notifications for Endorsement, Cancellation, and
// Cancel/Rewrite (ported from OutSystems NotifyLenderDockFor*). See
// LenderDockNotificationService for the fire-and-forget dispatch pattern.
builder.Services.AddHttpClient("lenderdock", c => c.Timeout = TimeSpan.FromSeconds(30));
builder.Services.AddScoped<InsureEdge.Application.Interfaces.ILenderDockClient, InsureEdge.Infrastructure.Services.LenderDockClient>();
builder.Services.AddScoped<InsureEdge.Infrastructure.Services.LenderDockRequestBuilder>();
builder.Services.AddSingleton<InsureEdge.Infrastructure.Services.LenderDockNotificationService>();
builder.Services.AddScoped<InsureEdge.Infrastructure.Services.LenderDockInboundService>();
builder.Services.AddScoped<InsureEdge.API.Filters.LenderDockBasicAuthFilter>();

// --- Infrastructure ---
builder.Services.AddScoped<IGroupRepository, GroupRepository>();
builder.Services.AddScoped<IUserRepository, UserRepository>();
builder.Services.AddScoped<IPasswordResetRepository, PasswordResetRepository>();
builder.Services.AddScoped<IClaimRepository, ClaimRepository>();
builder.Services.AddScoped<IAdjusterRepository, AdjusterRepository>();
builder.Services.AddScoped<InsureEdge.Application.Interfaces.IClientRepository, InsureEdge.Infrastructure.Repositories.ClientRepository>();
builder.Services.AddScoped<IPayeeRepository, PayeeRepository>();
builder.Services.AddScoped<InsureEdge.Application.Interfaces.ITaskRepository, InsureEdge.Infrastructure.Repositories.TaskRepository>();
builder.Services.AddScoped<InsureEdge.Application.Interfaces.IClaimLetterRepository, InsureEdge.Infrastructure.Repositories.ClaimLetterRepository>();
builder.Services.AddScoped<IConfigurationRepository, ConfigurationRepository>();
builder.Services.AddScoped<ILetterTemplateRepository, LetterTemplateRepository>();
builder.Services.AddScoped<IPolicyQuoteRepository, PolicyQuoteRepository>();
builder.Services.AddScoped<ISubmissionRepository, SubmissionRepository>();
builder.Services.AddScoped<IRatingRepository, RatingRepository>();
builder.Services.AddScoped<IBulkUploadRepository, BulkUploadRepository>();
builder.Services.AddScoped<ICurrentTenantService, CurrentTenantService>();  // ADR-010
builder.Services.AddScoped<IPermissionResolver, PermissionResolver>();
builder.Services.AddSingleton<IEmailService, SmtpEmailService>(); // stateless SMTP

// Document Generation (PRD): Plumsail integration module + IE_Policy_BL orchestration.
builder.Services.AddHttpClient("plumsail", c => c.Timeout = TimeSpan.FromSeconds(60));
builder.Services.AddScoped<IPlumsailDocumentGenerator, InsureEdge.Infrastructure.Documents.PlumsailDocumentGenerator>();
builder.Services.AddScoped<IDocumentGenerationService, InsureEdge.Infrastructure.Documents.DocumentGenerationService>();
builder.Services.AddScoped<IBlobStorageService, InsureEdge.Infrastructure.Documents.AzureBlobStorageService>();
// Go-Live WP-0 building blocks: state documents (SOTP-267/274/322/338/360).
builder.Services.AddScoped<IRiskStateResolver, InsureEdge.Infrastructure.Documents.RiskStateResolver>();
builder.Services.AddScoped<IStateDocumentResolver, InsureEdge.Infrastructure.Documents.StateDocumentResolver>();
// Go-Live WP-0: shared document package pipeline (Plumsail + static files → merged PDF or single file).
builder.Services.AddSingleton(InsureEdge.Infrastructure.Documents.DocumentPackageTiming.Default);
builder.Services.AddScoped<IProductDocumentLookup, InsureEdge.Infrastructure.Documents.ProductDocumentLookup>();
builder.Services.AddScoped<IDocumentPackageBuilder, InsureEdge.Infrastructure.Documents.DocumentPackageBuilder>();
builder.Services.AddScoped<IPolicyDocumentStore, InsureEdge.Infrastructure.Documents.PolicyDocumentStore>();
builder.Services.AddScoped<IDocumentPackageDefinition, InsureEdge.Infrastructure.Documents.DocumentPackageDefinition>();
// Go-Live WP-1: fixed documents (blob storage, or STATIC_DOCUMENTS_PATH locally) and the
// New Business Policy Package, generated in the background after Issue.
builder.Services.AddScoped<InsureEdge.Infrastructure.Documents.IStaticDocumentSource, InsureEdge.Infrastructure.Documents.StaticDocumentSource>();
builder.Services.AddScoped<IPolicyNoticeService, InsureEdge.Infrastructure.Documents.PolicyNoticeService>(); // Go-Live WP-2
builder.Services.AddScoped<IDoNotRenewNoticeService, InsureEdge.Infrastructure.Documents.DoNotRenewNoticeService>(); // Go-Live WP-3
builder.Services.AddScoped<IPendingCancellationService, InsureEdge.Infrastructure.Documents.PendingCancellationService>(); // Go-Live WP-4
builder.Services.AddSingleton<ProducerNonrenewalQueue>();
builder.Services.AddSingleton<IProducerNonrenewalQueue>(sp => sp.GetRequiredService<ProducerNonrenewalQueue>());
builder.Services.AddHostedService(sp => sp.GetRequiredService<ProducerNonrenewalQueue>());
builder.Services.AddSingleton<PolicyPackageQueue>();
builder.Services.AddSingleton<IPolicyPackageQueue>(sp => sp.GetRequiredService<PolicyPackageQueue>());
builder.Services.AddHostedService(sp => sp.GetRequiredService<PolicyPackageQueue>());
// Go-Live WP-0: policy emails. POLICY_EMAIL_MODE = Off (default) | Redirect (POLICY_EMAIL_REDIRECT_TO) | Live.
builder.Services.AddSingleton(sp => InsureEdge.Infrastructure.Email.PolicyEmailOptions.FromConfiguration(
    sp.GetRequiredService<IConfiguration>(), sp.GetRequiredService<ILoggerFactory>().CreateLogger("PolicyEmail")));
builder.Services.AddScoped<IPolicyRecipientResolver, InsureEdge.Infrastructure.Email.PolicyRecipientResolver>();
builder.Services.AddScoped<IPolicyEmailTemplateStore, InsureEdge.Infrastructure.Email.PolicyEmailTemplateStore>();
builder.Services.AddScoped<IEmailLog, InsureEdge.Infrastructure.Email.SqlEmailLog>();
builder.Services.AddScoped<IPolicyEmailService, InsureEdge.Infrastructure.Email.PolicyEmailService>();

builder.Services.AddScoped<InsureEdge.Infrastructure.Rating.RaterBootstrap>();
builder.Services.AddMemoryCache(); // aggregate-level "Cache in Minutes" support — still needed elsewhere
builder.Services.AddScoped<InsureEdge.Infrastructure.Rating.RaterFunctions>();
builder.Services.AddScoped<InsureEdge.Infrastructure.Rating.Rater>();
builder.Services.AddScoped<InsureEdge.Infrastructure.Rating.HbisPlanComparisonChart>();
builder.Services.AddScoped<InsureEdge.Infrastructure.Services.HbisLimitsAndCoveragesService>();

// --- Controllers ---
// Producer logins are limited to Dashboard, Quotes & Policies and Claims (QA D1-25).
builder.Services.AddControllers(opts => opts.Filters.Add<InsureEdge.API.Filters.ProducerModuleRestrictionFilter>());
builder.Services.AddEndpointsApiExplorer();

// --- CORS (allow frontend dev server) ---
// CORS_ORIGINS (comma or semicolon separated) replaces the default list. The default covers
// local ports 3000-3004 (one Vite per parallel worktree session) and the Render frontend.
var corsOrigins = (builder.Configuration["CORS_ORIGINS"] ?? "")
    .Split(new[] { ',', ';' }, StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
if (corsOrigins.Length == 0)
    corsOrigins = Enumerable.Range(3000, 5)
        .SelectMany(port => new[] { $"http://localhost:{port}", $"https://localhost:{port}" })
        .Append("https://insureedge-frontend.onrender.com")
        .ToArray();
builder.Services.AddCors(opts =>
    opts.AddDefaultPolicy(p =>
        p.WithOrigins(corsOrigins)
          .AllowAnyHeader()
          .AllowAnyMethod()
          .AllowCredentials())); // credentials required for cookie auth

var app = builder.Build();

// Additive, idempotent Report Management schema/catalog bootstrap. The SQL is embedded so
// local, published and container deployments use the same reviewed migration.
await InsureEdge.API.Services.ReportManagementDatabaseBootstrap.ApplyAsync(app.Services);

app.UseExceptionHandler(errApp => errApp.Run(async ctx =>
{
    var ex = ctx.Features.Get<Microsoft.AspNetCore.Diagnostics.IExceptionHandlerFeature>()?.Error;
    var log = ctx.RequestServices.GetRequiredService<ILogger<Program>>();
    log.LogError(ex, "Unhandled exception on {Method} {Path}", ctx.Request.Method, ctx.Request.Path);
    ctx.Response.StatusCode  = 500;
    ctx.Response.ContentType = "application/json";
    // Exception text can hold SQL, table names or customer data, so it is only shown in
    // Development. Elsewhere the client gets a trace id to find the logged error.
    var message = app.Environment.IsDevelopment() && ex != null
        ? ex.Message
        : $"An unexpected error occurred. Reference: {ctx.TraceIdentifier}";
    await ctx.Response.WriteAsync(System.Text.Json.JsonSerializer.Serialize(new { error = message }));
}));

app.UseCors();
if (!app.Environment.IsDevelopment()) app.UseHttpsRedirection();
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();

// Sync Plumsail template mapping from .env (PLUMSAIL_PROCESS_ID / PLUMSAIL_USER_ID) into
// product_document at startup, so a fresh clone just needs a filled-in .env instead of a
// manual SQL step. Only touches the row while it's still the seeded placeholder — a value
// set directly in the DB (e.g. for a real deployment) is left alone.
var plumsailProcessId = app.Configuration["PLUMSAIL_PROCESS_ID"];
var plumsailUserId = app.Configuration["PLUMSAIL_USER_ID"];
if (!string.IsNullOrWhiteSpace(plumsailProcessId) && !string.IsNullOrWhiteSpace(plumsailUserId))
{
    using var scope = app.Services.CreateScope();
    var db = scope.ServiceProvider.GetRequiredService<InsureEdgeDbContext>();
    var template = await db.ProductDocuments.FirstOrDefaultAsync(d =>
        d.ClientId == 1 && d.Name == "QuoteProposalDeclarationPage");
    if (template != null && (template.PlumsailProcessId?.StartsWith("REPLACE_WITH", StringComparison.OrdinalIgnoreCase) ?? true))
    {
        template.PlumsailProcessId = plumsailProcessId;
        template.PlumsailUserId = plumsailUserId;
        await db.SaveChangesAsync();
    }
}

// Copy email templates to output directory at startup
var templateSrc = Path.Combine(app.Environment.ContentRootPath, "..","InsureEdge.Infrastructure","Email","Templates");
var templateDst = Path.Combine(AppContext.BaseDirectory, "Email", "Templates");
if (Directory.Exists(templateSrc))
{
    Directory.CreateDirectory(templateDst);
    foreach (var file in Directory.GetFiles(templateSrc))
        File.Copy(file, Path.Combine(templateDst, Path.GetFileName(file)), overwrite: true);
}

using (var scope = app.Services.CreateScope())
{
    var raterBootstrap = scope.ServiceProvider.GetRequiredService<InsureEdge.Infrastructure.Rating.RaterBootstrap>();
    try
    {
        await raterBootstrap.BootstrapExcessFloodCoveragesAsync();
        await raterBootstrap.BootstrapHRHexzonesAsync();
        await raterBootstrap.BootstrapLRHexzonesAsync();
        await raterBootstrap.BootstrapStateTaxSheetAsync();
    }
    catch (Exception ex)
    {
        scope.ServiceProvider.GetRequiredService<ILogger<Program>>()
            .LogError(ex, "Rater bootstrap failed — HBRater tables may be unseeded");
    }
}

app.Run();
