// Go-Live WP-0: the shared document package pipeline (DocumentPackageBuilder) and the
// Quote Proposal Package's use of it (database/mssql-app/016_document_package_parts.sql).
using FluentAssertions;
using InsureEdge.Application.Interfaces;
using InsureEdge.Domain.Entities;
using InsureEdge.Infrastructure.Data;
using InsureEdge.Infrastructure.Documents;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;
using PdfSharpCore.Pdf;
using PdfSharpCore.Pdf.IO;
using Xunit;

namespace InsureEdge.UnitTests;

public class DocumentPackageBuilderTests
{
    private const long ClientId = 1;
    private readonly Mock<IPlumsailDocumentGenerator> _plumsail = new(MockBehavior.Strict);
    private readonly Mock<IBlobStorageService> _blob = new(MockBehavior.Strict);
    private readonly Mock<IProductDocumentLookup> _templates = new();
    private readonly Mock<IStateDocumentResolver> _stateDocs = new();
    private int _maxPolls = 50;

    private DocumentPackageBuilder Builder() => new(_plumsail.Object, _blob.Object, _templates.Object, _stateDocs.Object,
        new DocumentPackageTiming(TimeSpan.Zero, _maxPolls), NullLogger<DocumentPackageBuilder>.Instance);

    private static byte[] Pdf(int pages)
    {
        using var doc = new PdfDocument();
        for (var i = 0; i < pages; i++) doc.AddPage();
        using var ms = new MemoryStream();
        doc.Save(ms, false);
        return ms.ToArray();
    }

    private static int PageCount(byte[] pdf)
    {
        using var ms = new MemoryStream(pdf);
        return PdfReader.Open(ms, PdfDocumentOpenMode.Import).PageCount;
    }

    private void Template(string name, string processId = "proc", string userId = "user") =>
        _templates.Setup(t => t.GetAsync(ClientId, name, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new ProductDocument { ClientId = ClientId, Name = name, PlumsailProcessId = processId, PlumsailUserId = userId });

    private void PlumsailJob(string processId, string jobId, byte[] file, string contentType = "application/pdf")
    {
        _plumsail.Setup(p => p.GenerateDocAsync(It.IsAny<string>(), processId, "user")).ReturnsAsync(jobId);
        _plumsail.Setup(p => p.GetFileUrlAsync(jobId)).ReturnsAsync(($"https://files/{jobId}", true, ""));
        _plumsail.Setup(p => p.DownloadFileAsync($"https://files/{jobId}")).ReturnsAsync((file, contentType));
    }

    [Fact]
    public async Task Merges_plumsail_and_static_parts_in_order()
    {
        Template("Dec", "p1");
        PlumsailJob("p1", "job1", Pdf(2));
        _blob.Setup(b => b.DownloadAsync("static/soi.pdf", It.IsAny<CancellationToken>()))
            .ReturnsAsync(((Stream)new MemoryStream(Pdf(3)), (string?)"application/pdf"));

        var result = await Builder().BuildAsync(ClientId,
            new DocumentPart[] { new PlumsailPart("Dec", "{}"), new StaticBlobPart("static/soi.pdf") },
            DocumentPackageOutput.MergedPdf);

        result.Success.Should().BeTrue(result.Message);
        result.Message.Should().Be("Document generated successfully.");
        result.ContentType.Should().Be("application/pdf");
        PageCount(result.Bytes!).Should().Be(5);
    }

    [Fact]
    public async Task Optional_template_that_is_not_configured_is_left_out()
    {
        Template("Dec", "p1");
        PlumsailJob("p1", "job1", Pdf(1));
        _templates.Setup(t => t.GetAsync(ClientId, "Uw", It.IsAny<CancellationToken>()))
            .ReturnsAsync(new ProductDocument { PlumsailProcessId = "REPLACE_WITH_ID", PlumsailUserId = "user" });

        var result = await Builder().BuildAsync(ClientId,
            new DocumentPart[] { new PlumsailPart("Dec", "{}"), new PlumsailPart("Uw", "{}", IsOptional: true) },
            DocumentPackageOutput.MergedPdf);

        result.Success.Should().BeTrue(result.Message);
        PageCount(result.Bytes!).Should().Be(1);
    }

    [Fact]
    public async Task Required_template_that_is_not_configured_fails_with_its_name()
    {
        var result = await Builder().BuildAsync(ClientId,
            new DocumentPart[] { new PlumsailPart("QuoteProposalDeclarationPage", "{}", "Quote Proposal Declaration") },
            DocumentPackageOutput.MergedPdf);

        result.Success.Should().BeFalse();
        result.Message.Should().Be("Plumsail template mapping (ProductDocument) is not configured for the Quote Proposal Declaration.");
    }

    [Fact]
    public async Task Job_that_cannot_start_fails_with_its_name()
    {
        Template("Dec", "p1");
        _plumsail.Setup(p => p.GenerateDocAsync(It.IsAny<string>(), "p1", "user")).ReturnsAsync("");

        var result = await Builder().BuildAsync(ClientId,
            new DocumentPart[] { new PlumsailPart("Dec", "{}", "Quote Proposal Declaration") }, DocumentPackageOutput.MergedPdf);

        result.Message.Should().Be("Document generation could not be started (Quote Proposal Declaration).");
    }

    [Fact]
    public async Task Plumsail_error_stops_polling_at_once()
    {
        Template("Dec", "p1");
        _plumsail.Setup(p => p.GenerateDocAsync(It.IsAny<string>(), "p1", "user")).ReturnsAsync("job1");
        _plumsail.Setup(p => p.GetFileUrlAsync("job1")).ReturnsAsync(("", false, "400 Bad Request"));

        var result = await Builder().BuildAsync(ClientId, new DocumentPart[] { new PlumsailPart("Dec", "{}") },
            DocumentPackageOutput.MergedPdf);

        result.Message.Should().Be("Plumsail document generation error: 400 Bad Request");
        _plumsail.Verify(p => p.GetFileUrlAsync("job1"), Times.Once);
    }

    [Fact]
    public async Task Job_that_never_finishes_times_out_after_the_poll_limit()
    {
        _maxPolls = 3;
        Template("Dec", "p1");
        _plumsail.Setup(p => p.GenerateDocAsync(It.IsAny<string>(), "p1", "user")).ReturnsAsync("job1");
        _plumsail.Setup(p => p.GetFileUrlAsync("job1")).ReturnsAsync(("", true, ""));

        var result = await Builder().BuildAsync(ClientId, new DocumentPart[] { new PlumsailPart("Dec", "{}") },
            DocumentPackageOutput.MergedPdf);

        result.Message.Should().Be("Document generation timed out. Please try again.");
        _plumsail.Verify(p => p.GetFileUrlAsync("job1"), Times.Exactly(3));
    }

    [Fact]
    public async Task Missing_static_file_is_reported()
    {
        _blob.Setup(b => b.DownloadAsync("static/missing.pdf", It.IsAny<CancellationToken>()))
            .ReturnsAsync(((Stream Content, string? ContentType)?)null);

        var result = await Builder().BuildAsync(ClientId, new DocumentPart[] { new StaticBlobPart("static/missing.pdf") },
            DocumentPackageOutput.MergedPdf);

        result.Message.Should().Be("Static file missing: static/missing.pdf");
    }

    [Fact]
    public async Task Single_document_mode_returns_the_file_unchanged()
    {
        const string docx = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
        var wordFile = new byte[] { 0x50, 0x4B, 0x03, 0x04, 1, 2, 3 };
        Template("Notice", "p9");
        PlumsailJob("p9", "job9", wordFile, docx);

        var result = await Builder().BuildAsync(ClientId, new DocumentPart[] { new PlumsailPart("Notice", "{}") },
            DocumentPackageOutput.SingleDocument);

        result.Success.Should().BeTrue(result.Message);
        result.Bytes.Should().Equal(wordFile);
        result.ContentType.Should().Be(docx);
    }

    [Fact]
    public async Task Single_document_mode_rejects_more_than_one_part()
    {
        var result = await Builder().BuildAsync(ClientId,
            new DocumentPart[] { new StaticBlobPart("a.pdf"), new StaticBlobPart("b.pdf") }, DocumentPackageOutput.SingleDocument);

        result.Success.Should().BeFalse();
        result.Message.Should().Contain("exactly one document");
    }

    [Fact]
    public async Task State_document_uses_the_state_row_and_skips_states_without_one()
    {
        _stateDocs.Setup(s => s.GetAsync(ClientId, StateDocumentKinds.MandatoryNotice, "FL", It.IsAny<CancellationToken>()))
            .ReturnsAsync(new StateDocument { BlobPath = "state/FL.pdf", StateAbbreviation = "FL", DocumentKind = StateDocumentKinds.MandatoryNotice });
        _blob.Setup(b => b.DownloadAsync("state/FL.pdf", It.IsAny<CancellationToken>()))
            .ReturnsAsync(() => ((Stream)new MemoryStream(Pdf(1)), (string?)"application/pdf"));

        var florida = await Builder().BuildAsync(ClientId,
            new DocumentPart[] { new StateDocumentPart(StateDocumentKinds.MandatoryNotice, "FL", IsOptional: true) },
            DocumentPackageOutput.MergedPdf);
        var alaska = await Builder().BuildAsync(ClientId,
            new DocumentPart[] { new StaticBlobPart("state/FL.pdf"), new StateDocumentPart(StateDocumentKinds.MandatoryNotice, "AK", IsOptional: true) },
            DocumentPackageOutput.MergedPdf);
        var required = await Builder().BuildAsync(ClientId,
            new DocumentPart[] { new StateDocumentPart(StateDocumentKinds.CancelNonrenewNotice, "AK") },
            DocumentPackageOutput.SingleDocument);

        florida.Success.Should().BeTrue(florida.Message);
        alaska.Success.Should().BeTrue(alaska.Message);
        PageCount(alaska.Bytes!).Should().Be(1);
        required.Message.Should().Be("State document not configured: CancelNonrenewNotice for state 'AK'.");
    }

    // ── Quote Proposal Package ─────────────────────────────────────────────

    private static InsureEdgeDbContext Db() => new(new DbContextOptionsBuilder<InsureEdgeDbContext>()
        .UseSqlServer("Server=unused;Database=InsureEdge_App_DEV;Trusted_Connection=True;TrustServerCertificate=True").Options);

    [Fact]
    public async Task Quote_package_default_is_the_two_original_documents()
    {
        using var db = Db();
        var service = new DocumentGenerationService(db, Mock.Of<IPlumsailDocumentGenerator>(), Mock.Of<ICurrentTenantService>(),
            Mock.Of<IBlobStorageService>(), NullLogger<DocumentGenerationService>.Instance, Mock.Of<IDocumentPackageBuilder>(),
            Mock.Of<IPolicyDocumentStore>(), Mock.Of<IDocumentPackageDefinition>(), Mock.Of<IRiskStateResolver>());

        var parts = await service.ToDocumentPartsAsync(new Policy { Id = 7, ClientId = ClientId },
            DocumentPackageDefinition.Defaults(ClientId, DocumentPackageCodes.QuoteProposalPackage), "{\"x\":1}");

        parts.Should().HaveCount(2);
        parts[0].Should().BeEquivalentTo(new PlumsailPart("QuoteProposalDeclarationPage", "{\"x\":1}", "Quote Proposal Declaration", false));
        parts[1].Should().BeEquivalentTo(new PlumsailPart("UnderwriterSpecificChangeEndorsement", "{\"x\":1}", "Underwriter Specific Change Endorsement", true));
    }

    [Fact]
    public async Task Quote_package_state_part_uses_the_risk_location_state()
    {
        using var db = Db();
        var riskState = new Mock<IRiskStateResolver>();
        riskState.Setup(r => r.GetRiskStateAsync(7, It.IsAny<CancellationToken>())).ReturnsAsync("AL");
        var service = new DocumentGenerationService(db, Mock.Of<IPlumsailDocumentGenerator>(), Mock.Of<ICurrentTenantService>(),
            Mock.Of<IBlobStorageService>(), NullLogger<DocumentGenerationService>.Instance, Mock.Of<IDocumentPackageBuilder>(),
            Mock.Of<IPolicyDocumentStore>(), Mock.Of<IDocumentPackageDefinition>(), riskState.Object);

        var parts = await service.ToDocumentPartsAsync(new Policy { Id = 7, ClientId = ClientId }, new[]
        {
            new DocumentPackagePart { PartType = DocumentPartTypes.StateDocument, StateDocumentKind = StateDocumentKinds.MandatoryNotice, IsRequired = false },
        }, "{}");

        parts.Should().ContainSingle().Which.Should().BeEquivalentTo(
            new StateDocumentPart(StateDocumentKinds.MandatoryNotice, "AL", "{}", null, true));
    }

    [Fact]
    public void DocumentPackagePart_maps_to_its_app_table()
    {
        using var db = Db();
        var sql = db.DocumentPackageParts
            .Where(p => p.ClientId == 1 && p.PackageCode == DocumentPackageCodes.QuoteProposalPackage && p.IsActive)
            .OrderBy(p => p.SortOrder).ToQueryString();

        sql.Should().Contain("FROM [DocumentPackagePart]");
        sql.Should().Contain("[StateDocumentKind]").And.Contain("[IsRequired]").And.Contain("ORDER BY [d].[SortOrder]");
    }
}
