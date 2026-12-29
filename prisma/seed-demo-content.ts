import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Refusing to seed synthetic demo content in production.");
  }

  const hrUser = await prisma.user.findUnique({ where: { employeeCode: "DEMO-0002" } });
  const directorUser = await prisma.user.findUnique({ where: { employeeCode: "DEMO-0003" } });
  const deptHr = await prisma.department.findFirst({ orderBy: { code: "asc" } });
  if (!hrUser || !directorUser) {
    throw new Error("Run base prisma/seed.ts first.");
  }

  // 1. Categories
  const catHr = await prisma.contentCategory.upsert({
    where: { code: "CAT-HR" },
    update: {},
    create: { code: "CAT-HR", name: "Nhân sự & Chính sách", slug: "nhan-su-chinh-sach", sortOrder: 1 },
  });
  const catEhs = await prisma.contentCategory.upsert({
    where: { code: "CAT-EHS" },
    update: {},
    create: { code: "CAT-EHS", name: "An toàn lao động (EHS)", slug: "an-toan-lao-dong", sortOrder: 2 },
  });

  // 2. Policies (with v1.0 SUPERSEDED & v2.0 PUBLISHED for live Side-by-Side Diff!)
  const policy1 = await prisma.content.upsert({
    where: { contentCode: "CS-HR-012" },
    update: {},
    create: {
      contentCode: "CS-HR-012",
      slug: "quy-trinh-xin-nghi-benh-bhxh",
      contentType: "POLICY",
      categoryId: catHr.id,
      ownerDepartmentId: deptHr?.id ?? null,
      status: "PUBLISHED",
      createdById: hrUser.id,
    },
  });

  await prisma.contentVersion.upsert({
    where: { contentId_versionNumber: { contentId: policy1.id, versionNumber: 1 } },
    update: {},
    create: {
      contentId: policy1.id,
      versionNumber: 1,
      versionLabel: "1.0",
      title: "Quy trình xin nghỉ bệnh và nộp giấy nghỉ hưởng BHXH",
      summary: "Hướng dẫn thông báo nghỉ bệnh và nộp chứng từ BHXH (phiên bản 1.0).",
      bodyJson: {
        type: "doc",
        content: [
          { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "1. Phạm vi áp dụng" }] },
          { type: "paragraph", content: [{ type: "text", text: "Áp dụng cho toàn thể cán bộ công nhân viên chính thức tại nhà máy và khối văn phòng." }] },
          { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "2. Quy định nộp chứng từ" }] },
          { type: "paragraph", content: [{ type: "text", text: "Thời hạn nộp giấy chứng nhận nghỉ việc hưởng BHXH (Mẫu C65-HD): trong vòng 03 ngày làm việc kể từ ngày nghỉ." }] },
        ],
      },
      plainTextSearch: "quy trinh xin nghi benh va nop giay nghi huong bhxh 03 ngay lam viec",
      changeSummary: "Ban hành lần đầu phiên bản 1.0",
      effectiveFrom: new Date("2025-01-01T00:00:00Z"),
      status: "SUPERSEDED",
      createdById: hrUser.id,
      approvedById: directorUser.id,
      publishedById: hrUser.id,
      publishedAt: new Date("2025-01-01T00:00:00Z"),
    },
  });

  const policy1v2 = await prisma.contentVersion.upsert({
    where: { contentId_versionNumber: { contentId: policy1.id, versionNumber: 2 } },
    update: {},
    create: {
      contentId: policy1.id,
      versionNumber: 2,
      versionLabel: "2.0",
      title: "Quy trình xin nghỉ bệnh và nộp giấy nghỉ hưởng BHXH",
      summary: "Cập nhật thời hạn nộp chứng từ lên 05 ngày làm việc và hướng dẫn nộp mẫu BM-HR-012 mới.",
      bodyJson: {
        type: "doc",
        content: [
          { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "1. Phạm vi áp dụng" }] },
          { type: "paragraph", content: [{ type: "text", text: "Áp dụng cho toàn thể cán bộ công nhân viên chính thức tại nhà máy và khối văn phòng." }] },
          { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "2. Quy định nộp chứng từ" }] },
          { type: "paragraph", content: [{ type: "text", text: "Thời hạn nộp giấy chứng nhận nghỉ việc hưởng BHXH (Mẫu C65-HD): trong vòng 05 ngày làm việc kể từ ngày đi làm trở lại." }] },
          { type: "paragraph", content: [{ type: "text", text: "Nhân viên cần thông báo cho Tổ trưởng ca trước ít nhất 02 tiếng trước giờ vào ca." }] },
        ],
      },
      plainTextSearch: "quy trinh xin nghi benh va nop giay nghi huong bhxh 05 ngay lam viec to truong ca",
      changeSummary: "Tăng thời hạn nộp giấy nghỉ ốm từ 03 ngày lên 05 ngày làm việc kể từ ngày đi làm lại.",
      effectiveFrom: new Date("2026-12-01T00:00:00Z"),
      status: "PUBLISHED",
      createdById: hrUser.id,
      approvedById: directorUser.id,
      publishedById: hrUser.id,
      publishedAt: new Date("2026-12-20T01:00:00Z"),
    },
  });

  await prisma.content.update({
    where: { id: policy1.id },
    data: { currentPublishedVersionId: policy1v2.id, status: "PUBLISHED" },
  });

  const policy2 = await prisma.content.upsert({
    where: { contentCode: "CS-EHS-001" },
    update: {},
    create: {
      contentCode: "CS-EHS-001",
      slug: "quy-dinh-bao-ho-lao-dong-xuong-san-xuat",
      contentType: "POLICY",
      categoryId: catEhs.id,
      ownerDepartmentId: deptHr?.id ?? null,
      status: "PUBLISHED",
      createdById: hrUser.id,
    },
  });

  const policy2v1 = await prisma.contentVersion.upsert({
    where: { contentId_versionNumber: { contentId: policy2.id, versionNumber: 1 } },
    update: {},
    create: {
      contentId: policy2.id,
      versionNumber: 1,
      versionLabel: "1.0",
      title: "Quy định trang bị bảo hộ lao động tại xưởng sản xuất",
      summary: "Bắt buộc mang giày bảo hộ, kính chắn bụi và nút tai chống ồn trong khu vực máy CNC.",
      bodyJson: {
        type: "doc",
        content: [
          { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "1. Trang bị bắt buộc" }] },
          { type: "paragraph", content: [{ type: "text", text: "100% công nhân viên khi bước vào khu vực xưởng CNC phải mang đầy đủ giày bảo hộ mũi thép, kính bảo hộ và nút tai chống ồn." }] },
        ],
      },
      plainTextSearch: "quy dinh trang bi bao ho lao dong xuong san xuat giay bao ho kinh cnc",
      changeSummary: "Ban hành chính thức quy định PPE 2026.",
      effectiveFrom: new Date("2026-01-01T00:00:00Z"),
      status: "PUBLISHED",
      createdById: hrUser.id,
      approvedById: directorUser.id,
      publishedById: hrUser.id,
      publishedAt: new Date("2026-12-15T01:00:00Z"),
    },
  });

  await prisma.content.update({
    where: { id: policy2.id },
    data: { currentPublishedVersionId: policy2v1.id, status: "PUBLISHED" },
  });

  // 3. Announcements + Recipients for all 40 demo users
  const allEmployees = await prisma.user.findMany({
    where: { status: "ACTIVE" },
    include: {
      employeeProfile: {
        include: { factory: true, division: true, department: true, section: true, line: true },
      },
    },
  });

  const ann1 = await prisma.announcement.upsert({
    where: { announcementCode: "TB-2026-048" },
    update: {},
    create: {
      announcementCode: "TB-2026-048",
      slug: "dieu-chinh-lich-nghi-tet-duong-lich-2027",
      priority: "URGENT",
      status: "PUBLISHED",
      requiresAck: true,
      isPinned: true,
      ownerDepartmentId: deptHr?.id ?? null,
      createdById: hrUser.id,
      publishedById: hrUser.id,
      publishedAt: new Date("2026-12-28T02:00:00Z"),
      displayFrom: new Date("2026-12-01T00:00:00Z"),
    },
  });

  await prisma.announcementVersion.upsert({
    where: { announcementId_versionNumber: { announcementId: ann1.id, versionNumber: 1 } },
    update: {},
    create: {
      announcementId: ann1.id,
      versionNumber: 1,
      title: "Điều chỉnh lịch nghỉ Tết Dương lịch 2027 — Toàn công ty",
      summary: "Thông báo chính thức thời gian nghỉ lễ, bố trí ca trực bảo trì và yêu cầu toàn thể nhân sự xác nhận đã đọc trước 17:00 ngày 30/12/2026.",
      bodyJson: {
        type: "doc",
        content: [
          { type: "paragraph", content: [{ type: "text", text: "Ban Giám đốc thông báo lịch nghỉ Tết Dương lịch 2027 áp dụng cho toàn thể cán bộ công nhân viên Nhà máy Số 1 và Nhà máy Số 2." }] },
          { type: "paragraph", content: [{ type: "text", text: "Thời gian nghỉ: Thứ Sáu ngày 01/01/2027. Toàn bộ các chuyền sản xuất trở lại làm việc bình thường từ ca 1 ngày 02/01/2027." }] },
          { type: "paragraph", content: [{ type: "text", text: "Đề nghị toàn thể nhân viên đọc kỹ và bấm nút Xác nhận đã đọc ở cuối trang này." }] },
        ],
      },
      plainTextSearch: "dieu chinh lich nghi tet duong lich 2027 toan cong ty xac nhan da doc",
      changeSummary: "Ban hành thông báo lịch nghỉ Tết Dương lịch 2027.",
      createdById: hrUser.id,
    },
  });

  const ann2 = await prisma.announcement.upsert({
    where: { announcementCode: "TB-2026-047" },
    update: {},
    create: {
      announcementCode: "TB-2026-047",
      slug: "cap-nhat-bieu-mau-xin-nghi-benh-v2",
      priority: "IMPORTANT",
      status: "PUBLISHED",
      requiresAck: false,
      ownerDepartmentId: deptHr?.id ?? null,
      createdById: hrUser.id,
      publishedById: hrUser.id,
      publishedAt: new Date("2026-12-26T02:00:00Z"),
      displayFrom: new Date("2026-12-01T00:00:00Z"),
    },
  });

  await prisma.announcementVersion.upsert({
    where: { announcementId_versionNumber: { announcementId: ann2.id, versionNumber: 1 } },
    update: {},
    create: {
      announcementId: ann2.id,
      versionNumber: 1,
      title: "Áp dụng quy trình nghỉ bệnh & biểu mẫu BM-HR-012 phiên bản 2.0",
      summary: "Thời hạn nộp giấy nghỉ hưởng BHXH được kéo dài từ 03 ngày lên 05 ngày làm việc kể từ ngày đi làm lại.",
      bodyJson: {
        type: "doc",
        content: [
          { type: "paragraph", content: [{ type: "text", text: "Phòng Nhân sự thông báo áp dụng phiên bản 2.0 của Quy trình xin nghỉ bệnh (CS-HR-012) cùng biểu mẫu mới BM-HR-012." }] },
        ],
      },
      plainTextSearch: "ap dung quy trinh nghi benh bieu mau bm-hr-012 phien ban 2.0",
      changeSummary: "Thông báo áp dụng biểu mẫu BM-HR-012 v2.0.",
      createdById: hrUser.id,
    },
  });

  for (const ann of [ann1, ann2]) {
    await prisma.announcementRecipient.createMany({
      data: allEmployees.map((u) => ({
        announcementId: ann.id,
        userId: u.id,
        employeeCodeSnapshot: u.employeeCode ?? u.id,
        factoryCodeSnapshot: u.employeeProfile?.factory?.code ?? null,
        divisionCodeSnapshot: u.employeeProfile?.division?.code ?? null,
        departmentCodeSnapshot: u.employeeProfile?.department?.code ?? null,
        sectionCodeSnapshot: u.employeeProfile?.section?.code ?? null,
        lineCodeSnapshot: u.employeeProfile?.line?.code ?? null,
      })),
      skipDuplicates: true,
    });
  }

  // 4. Documents
  const doc1 = await prisma.document.upsert({
    where: { documentCode: "BM-HR-012" },
    update: {},
    create: {
      documentCode: "BM-HR-012",
      title: "Đơn đề nghị nghỉ bệnh & hưởng chế độ BHXH",
      description: "Biểu mẫu chuẩn nộp cho Phòng Nhân sự kèm giấy chứng nhận nghỉ việc hưởng BHXH.",
      categoryId: catHr.id,
      ownerDepartmentId: deptHr?.id ?? null,
      linkedContentId: policy1.id,
      status: "PUBLISHED",
      createdById: hrUser.id,
    },
  });

  const doc1v1 = await prisma.documentVersion.upsert({
    where: { documentId_versionNumber: { documentId: doc1.id, versionNumber: 1 } },
    update: {},
    create: {
      documentId: doc1.id,
      versionNumber: 1,
      versionLabel: "2.0",
      storageKey: "documents/2026/12/demo-bm-hr-012-v2.pdf",
      originalFileName: "BM-HR-012_DonXinNghiBenh_v2.0.pdf",
      mimeType: "application/pdf",
      fileSize: 245760,
      checksum: "demo-sha256-bm-hr-012-v2",
      effectiveFrom: new Date("2026-12-01T00:00:00Z"),
      changeSummary: "Cập nhật mẫu đơn theo quy trình CS-HR-012 v2.0",
      uploadedById: hrUser.id,
      status: "PUBLISHED",
    },
  });

  await prisma.document.update({
    where: { id: doc1.id },
    data: { currentPublishedVersionId: doc1v1.id, status: "PUBLISHED" },
  });

  // 5. FAQs
  const faqCat = await prisma.faqCategory.upsert({
    where: { code: "FAQ-HR" },
    update: {},
    create: { code: "FAQ-HR", name: "Chế độ & Nghỉ phép", slug: "che-do-nghi-phep", sortOrder: 1 },
  });

  await prisma.faqArticle.upsert({
    where: { slug: "nop-giay-nghi-om-trong-bao-lau" },
    update: {},
    create: {
      categoryId: faqCat.id,
      slug: "nop-giay-nghi-om-trong-bao-lau",
      question: "Tôi cần nộp giấy chứng nhận nghỉ ốm hưởng BHXH trong thời hạn bao lâu?",
      answerText: "Theo Quy trình CS-HR-012 phiên bản 2.0, bạn cần nộp bản gốc Giấy chứng nhận nghỉ việc hưởng BHXH (Mẫu C65-HD) kèm đơn BM-HR-012 cho Phòng Nhân sự trong vòng 05 ngày làm việc kể từ ngày đi làm trở lại.",
      plainTextSearch: "nop giay chung nhan nghi om huong bhxh trong thoi han bao lau 05 ngay lam viec",
      linkedContentId: policy1.id,
      linkedDocumentId: doc1.id,
      isPublished: true,
    },
  });

  console.log("Demo content seeded successfully.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
