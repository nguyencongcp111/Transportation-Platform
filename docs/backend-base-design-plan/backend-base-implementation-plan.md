# Backend Base Foundation – Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dựng `base-backend/` gồm `api-gateway` (Spring Cloud Gateway Server WebFlux) và `identity-service` (Spring Web MVC) ở mức khung, có PostgreSQL + Flyway, chuẩn lỗi Problem Details, request ID, testing và CI; đổi `base/` thành `base-frontend/`. Không có nghiệp vụ.

**Architecture:** Monorepo. `base-backend/pom.xml` là parent + aggregator (chỉ quản lý version/plugin, không có code dùng chung). Hai application độc lập: gateway (cổng 8080, đúng chỗ Vite proxy `/api` đang trỏ tới) định tuyến theo resource (`/api/auth/**`, `/api/users/**`) tới identity-service (cổng 8081). Mỗi application tự có xử lý lỗi, request ID và cấu hình riêng. Docker Compose chỉ chạy PostgreSQL.

**Tech Stack:** Java 21, Spring Boot 4.2, Spring Cloud 2026.0 (Gateway Server WebFlux), Maven Wrapper, Spring Web MVC, Actuator, Jakarta Validation, Spring Data JPA, PostgreSQL 19, Flyway, JUnit 5, Spring Boot Test, Mockito, Testcontainers 2, Docker Compose, GitHub Actions.

**Spec:** `docs/backend-base-design-plan/backend-base-design.md` (Backend Base Design v1.1)

## Global Constraints

- Mã backend nằm trong `C:\Projects\TransportationPlatform\base-backend`; mọi lệnh Maven chạy trong thư mục này bằng `.\mvnw.cmd` (Windows) hoặc `./mvnw` (CI). Git repo ở thư mục gốc `C:\Projects\TransportationPlatform`.
- Java 21. Spring Boot 4.2.x. Spring Cloud release train tương thích với Boot 4.2 (mặc định 2026.0.x; Task 2 kiểm tra).
- **Mọi version dependency và plugin khai báo tập trung ở `base-backend/pom.xml`**; module con không ghi `<version>` cho dependency.
- Không tạo module `common`, `shared`, `core` ở cấp backend. Code trùng lặp nhỏ giữa gateway và identity (hằng số request ID, mã lỗi) được chấp nhận.
- Package gốc: `com.transportation.gateway` và `com.transportation.identity`.
- Dependency chỉ gồm các mục ở Design §2.1. Không Lombok, không MapStruct, không springdoc, không Spring Security, không Redis/RabbitMQ/WebSocket/Eureka/Config Server/tracing. DTO dùng Java record.
- Gateway: Spring Cloud Gateway **Server WebFlux**. Identity: **Spring Web MVC**. Không trộn hai mô hình trong một application.
- Route theo resource: `/api/auth/**` và `/api/users/**` → identity-service; `/api/health/identity` → `/actuator/health` của identity (rewrite). Không tạo endpoint giả trong code production. Chưa có API versioning.
- Request ID tại gateway chỉ cam kết trong access log; không thêm thư viện context propagation.
- Pagination chỉ ghi quy ước trong README; không tạo DTO/class pagination.
- Thực thi trực tiếp trên branch `base`.
- Lỗi: RFC 9457 Problem Details, `Content-Type: application/problem+json`, thêm `code`, `errors` (chỉ khi validation), `requestId`. Validation → **422** `VALIDATION_ERROR`, title `Validation Failed`. Không bao giờ trả stack trace, SQL hay message của exception nội bộ.
- Request ID: header `X-Request-Id`; hợp lệ khi khớp `^[A-Za-z0-9._-]{1,64}$`, nếu thiếu hoặc không hợp lệ thì tạo UUID mới; luôn trả lại trong response header; MDC key `requestId`; MDC luôn được xóa sau request.
- JPA `spring.jpa.hibernate.ddl-auto: validate`; schema chỉ thay đổi qua Flyway SQL tại `src/main/resources/db/migration/`.
- Thời gian: Jackson và Hibernate dùng UTC.
- Profile: `local` (mặc định khi chạy tay, qua `spring.profiles.default: local`) và `test`. Secret (mật khẩu DB) **chỉ** lấy từ biến môi trường, không có giá trị mặc định trong repo.
- Mỗi service có database và user riêng: `identity_db` / `identity_user`. User không phải superuser.
- Docker Compose chỉ chạy PostgreSQL (`postgres:19-alpine`). Testcontainers dùng cùng image.
- Không có endpoint giả trong code production; endpoint phục vụ test chỉ nằm trong `src/test`.
- Commit theo task, dùng đường dẫn cụ thể (không `git add -A`), message kết thúc bằng `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Nếu API thư viện khác plan do phiên bản (Boot 4 tách module, Testcontainers 2 đổi tên artifact, đổi tên property của Gateway…), làm theo tài liệu chính thức của phiên bản đã cài và ghi lại.

## Review Focus

1. Header `X-Request-Id` độc hại hoặc quá dài (xuống dòng, khoảng trắng, 10 KB) → bị thay bằng UUID mới, không được echo lại hay ghi vào log. *(Task 5, Task 7)*
2. Identity-service chưa chạy hoặc đã tắt → gateway trả **503** Problem Details có `requestId`, không phải 500 hay trang lỗi HTML, không lộ "Connection refused". *(Task 8)*
3. Gọi đường dẫn không có route (`/api/unknown`) → gateway trả **404** Problem Details `ROUTE_NOT_FOUND`, không phải Whitelabel page. *(Task 8)*
4. Exception không lường trước trong identity (ví dụ message chứa SQL) → **500** `INTERNAL_ERROR` với detail chung chung, body không chứa message gốc. *(Task 6)*
5. Body JSON hỏng → **400** `MALFORMED_REQUEST`, không phải 500. *(Task 6)*

---

## Tổng quan giai đoạn

| Giai đoạn | Task | Kết quả |
|---|---|---|
| **I. Chuẩn bị repo** | 1 | `base/` → `base-frontend/`, CI frontend |
| **II. Khung backend** | 2 – 3 | Parent POM, Maven Wrapper, 2 application chạy được; PostgreSQL qua Compose |
| **III. Identity service** | 4 – 6 | JPA + Flyway + Testcontainers; request ID + log; Problem Details + validation |
| **IV. Gateway** | 7 – 8 | Routing + request ID + health; chuẩn hóa lỗi tại gateway |
| **V. Hoàn thiện** | 9 – 10 | CI backend, README, kiểm tra end-to-end; push và xác nhận CI xanh |

## Phụ thuộc giữa các task

```
1 ─► 2 ─► 3 ─► 4 ─► 5 ─► 6 ─┐
          └──────► 7 ─► 8 ─┴─► 9 ─► 10
```

| Task | Phụ thuộc | Lý do |
|---|---|---|
| 2 | 1 | Repo đã có cấu trúc thư mục mới |
| 3 | 2 | Compose đặt trong `base-backend/` |
| 4 | 3 | Cần database `identity_db` để chạy local; test dùng Testcontainers |
| 5 | 4 | Log pattern nằm trong `application.yml` của identity |
| 6 | 5 | Problem Details đọc `requestId` từ MDC |
| 7 | 2 | Gateway độc lập với code identity (test dùng upstream giả) |
| 8 | 7 | Chuẩn hóa lỗi dùng request ID của Task 7 |
| 9 | 6, 8 | CI và README mô tả toàn bộ |
| 10 | 9 | Cần CI workflow trên GitHub |

Thứ tự thực hiện tuần tự 1 → 10 (Task 7–8 có thể làm trước 4–6 nếu muốn).

**Ước lượng cho Sprint 1 tuần:** Ngày 1: Task 1–2 · Ngày 2: Task 3–4 · Ngày 3: Task 5–6 · Ngày 4: Task 7–8 · Ngày 5: Task 9–10.

---

### Task 1: Đổi `base/` thành `base-frontend/` và CI frontend

**Mục tiêu:** Frontend nằm ở `base-frontend/`, vẫn chạy đủ `npm run verify`; có workflow `frontend.yml` lọc theo thư mục.

**Files:**
- Move: `base/` → `base-frontend/` (`git mv`)
- Modify: `base-frontend/README.md` (đường dẫn, nếu có tham chiếu `base/`), `.gitattributes`
- Create: `.github/workflows/frontend.yml`
- Add (đã có sẵn, chưa commit): `docs/backend-base-design-plan/backend-base-design.md` (v1.1), `docs/backend-base-design-plan/backend-base-implementation-plan.md`

**Interfaces:**
- Produces: thư mục `base-frontend/`; workflow `Frontend CI`.

- [ ] **Step 1: Đổi tên thư mục**

```powershell
cd C:\Projects\TransportationPlatform
git mv base base-frontend
```

Không sửa các tài liệu cũ trong `docs/superpowers/` (đó là lịch sử); chỉ sửa README của frontend nếu có đường dẫn `base/`.

- [ ] **Step 2: Bổ sung `.gitattributes`** thêm dòng `*.cmd text eol=crlf` (để `mvnw.cmd` ở Task 2 giữ CRLF; các file khác vẫn LF).

- [ ] **Step 3: Kiểm chứng frontend sau khi đổi tên**

Run (trong `base-frontend/`): `npm ci; npm run verify`
Expected: exit 0, 97 test pass, build thành công.

- [ ] **Step 4: Viết `.github/workflows/frontend.yml`**

- `name: Frontend CI`
- `on.push.branches` và `on.pull_request.branches`: `[main, base]`; `paths`: `base-frontend/**`, `.github/workflows/frontend.yml`
- Job `verify` trên `ubuntu-latest`, `defaults.run.working-directory: base-frontend`
- Steps: `actions/checkout`, `actions/setup-node` với `node-version-file: base-frontend/.nvmrc`, `cache: npm`, `cache-dependency-path: base-frontend/package-lock.json`; `npm ci`; `npm run verify`
- Dùng major version mới nhất của các action tại thời điểm làm (kiểm tra trên GitHub Marketplace).

- [ ] **Step 5: Kiểm tra cú pháp YAML**

Run: `python -c "import yaml,sys; yaml.safe_load(open('.github/workflows/frontend.yml',encoding='utf-8')); print('ok')"`
Expected: `ok`.

- [ ] **Step 6: Commit**

```powershell
git add -- base-frontend .gitattributes .github/workflows/frontend.yml docs/backend-base-design-plan
git commit -m "chore: rename frontend to base-frontend and add frontend CI"
```

Kiểm tra `git status`: không còn thư mục `base/`.

**Acceptance Criteria:** `base/` không còn; `npm run verify` trong `base-frontend/` exit 0; `frontend.yml` hợp lệ, chỉ kích hoạt theo `base-frontend/**` và chính nó.
**Definition of Done:** AC đạt, đã commit, `git status` sạch với các file của task.

---

### Task 2: Parent POM, Maven Wrapper và hai application khung

**Mục tiêu:** `.\mvnw.cmd verify` build được `api-gateway` và `identity-service`, mỗi app khởi động được context; version tập trung ở parent.

**Files:**
- Create: `base-backend/pom.xml`, `base-backend/mvnw`, `base-backend/mvnw.cmd`, `base-backend/.mvn/wrapper/maven-wrapper.properties`, `base-backend/.gitignore`
- Create: `base-backend/api-gateway/pom.xml`, `.../src/main/java/com/transportation/gateway/ApiGatewayApplication.java`, `.../src/main/resources/application.yml`, `.../src/test/java/com/transportation/gateway/ApiGatewayApplicationTests.java`
- Create: `base-backend/services/identity-service/pom.xml`, `.../src/main/java/com/transportation/identity/IdentityServiceApplication.java`, `.../src/main/resources/application.yml`, `.../src/test/java/com/transportation/identity/IdentityServiceApplicationTests.java`

**Interfaces:**
- Produces:
  - Parent `com.transportation:base-backend:0.0.1-SNAPSHOT`, `packaging pom`, `<modules>`: `api-gateway`, `services/identity-service`
  - Parent kế thừa `org.springframework.boot:spring-boot-starter-parent:4.2.x`; `<properties>`: `java.version=21`, `spring-cloud.version`; import BOM `org.springframework.cloud:spring-cloud-dependencies` trong `dependencyManagement`; Testcontainers do BOM của Boot quản lý (chỉ khai báo version ở parent nếu Boot không quản lý)
  - `api-gateway`: dependency `spring-cloud-starter-gateway-server-webflux`, `spring-boot-starter-actuator`, test `spring-boot-starter-test`; `spring.application.name: api-gateway`, `server.port: 8080`
  - `identity-service`: `spring-boot-starter-web` (Boot 4: `spring-boot-starter-webmvc` nếu starter đổi tên), `spring-boot-starter-actuator`, `spring-boot-starter-validation`, test `spring-boot-starter-test`; `spring.application.name: identity-service`, `server.port: 8081`
  - Cả hai: `management.endpoints.web.exposure.include: health`

- [ ] **Step 1: Kiểm tra tương thích Boot ↔ Cloud**

Đối chiếu bảng tương thích tại https://spring.io/projects/spring-cloud (mục "Release train Spring Boot compatibility"). Nếu 2026.0.x hỗ trợ Boot 4.2 → dùng 4.2.x. Nếu không → dùng bản Boot cao nhất mà 2026.0.x hỗ trợ và ghi Ruling. Ghi version đã chọn vào commit message.

- [ ] **Step 2: Tạo parent POM và Maven Wrapper**

Tạo `pom.xml` theo Interfaces. Sinh wrapper bằng một Maven tạm thời (máy chưa cài Maven): tải Apache Maven bản ổn định mới nhất vào thư mục scratchpad (không trong repo), chạy `mvn -N wrapper:wrapper -Dtype=only-script` trong `base-backend/`, rồi xóa Maven tạm. Kiểm tra `.mvn/wrapper/maven-wrapper.properties` ghim `distributionUrl`.
`base-backend/.gitignore`: `target/`, `.env`, `*.log`, `.idea/`, `*.iml`.

- [ ] **Step 3: Viết test khung (fail vì chưa có application)**

```java
// api-gateway: ApiGatewayApplicationTests
@SpringBootTest
class ApiGatewayApplicationTests {
    @Test
    void contextLoads() {}
}
```

```java
// identity-service: IdentityServiceApplicationTests
@SpringBootTest
class IdentityServiceApplicationTests {
    @Test
    void contextLoads() {}
}
```

- [ ] **Step 4: Chạy để thấy fail**

Run: `.\mvnw.cmd -q verify`
Expected: FAIL (không tìm thấy `@SpringBootConfiguration`).

- [ ] **Step 5: Tạo `ApiGatewayApplication` và `IdentityServiceApplication`** (class `@SpringBootApplication` có `main`), cùng hai `application.yml` theo Interfaces.

- [ ] **Step 6: Chạy để thấy pass**

Run: `.\mvnw.cmd verify`
Expected: `BUILD SUCCESS`, reactor gồm 3 project.
Run: `git ls-files --stage base-backend/mvnw` sau khi add → mode `100755`; nếu không, chạy `git update-index --chmod=+x base-backend/mvnw`.

- [ ] **Step 7: Chạy thử hai application**

Run: `.\mvnw.cmd -pl services/identity-service spring-boot:run` → `curl http://localhost:8081/actuator/health` trả `{"status":"UP"}`. Dừng. Tương tự `-pl api-gateway` với cổng 8080.

- [ ] **Step 8: Commit**

```powershell
git add -- base-backend
git update-index --chmod=+x base-backend/mvnw
git commit -m "chore(backend): add Maven parent, wrapper, api-gateway and identity-service skeletons"
```

**Acceptance Criteria:** `.\mvnw.cmd verify` thành công với Java 21; module con không có `<version>` cho dependency; mỗi app chạy độc lập và `/actuator/health` trả UP; chỉ endpoint `health` được expose.
**Definition of Done:** AC đạt; `mvnw` có quyền thực thi trong git; đã commit.

---

### Task 3: PostgreSQL bằng Docker Compose

**Mục tiêu:** `docker compose up -d` chạy PostgreSQL 19 với `identity_db` và `identity_user` (không phải superuser), mật khẩu lấy từ `.env`.

**Files:**
- Create: `base-backend/docker-compose.yml`, `base-backend/docker/postgres/init/01-identity.sh`, `base-backend/.env.example`

**Interfaces:**
- Produces: biến môi trường `POSTGRES_PORT` (mặc định `5432`), `POSTGRES_PASSWORD` (superuser của container), `IDENTITY_DB_PASSWORD`; database `identity_db`, user `identity_user`.

- [ ] **Step 1: Viết `docker-compose.yml`**

Service `postgres`: image `postgres:19-alpine`; `environment`: `POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:?Set POSTGRES_PASSWORD in .env}`, `IDENTITY_DB_PASSWORD: ${IDENTITY_DB_PASSWORD:?Set IDENTITY_DB_PASSWORD in .env}`; `ports: "${POSTGRES_PORT:-5432}:5432"`; volume có tên `postgres-data`; mount `./docker/postgres/init` vào `/docker-entrypoint-initdb.d:ro`; `healthcheck` bằng `pg_isready -U postgres`.

- [ ] **Step 2: Viết `01-identity.sh`** (chạy lần đầu khi volume trống): dùng `psql -v ON_ERROR_STOP=1` tạo `identity_user` với `LOGIN PASSWORD` lấy từ `$IDENTITY_DB_PASSWORD` (truyền qua `-v`, dùng `:'pw'` để quote an toàn), tạo `identity_db OWNER identity_user`, `REVOKE ALL ON DATABASE identity_db FROM PUBLIC`. File phải là LF.

- [ ] **Step 3: Viết `.env.example`** với `POSTGRES_PORT=5432`, `POSTGRES_PASSWORD=change-me`, `IDENTITY_DB_PASSWORD=change-me`, kèm chú thích "copy thành .env; .env không được commit".

- [ ] **Step 4: Kiểm chứng**

```powershell
Copy-Item .env.example .env
docker compose up -d
docker compose exec postgres psql -U identity_user -d identity_db -c "select current_user, current_database();"
docker compose exec postgres psql -U postgres -tAc "select rolsuper from pg_roles where rolname='identity_user';"
```

Expected: `identity_user | identity_db`; dòng thứ hai in `f`.
Run: `docker compose config` khi `.env` thiếu `IDENTITY_DB_PASSWORD` → báo lỗi `Set IDENTITY_DB_PASSWORD in .env`.

- [ ] **Step 5: Commit**

```powershell
git add -- base-backend/docker-compose.yml base-backend/docker base-backend/.env.example
git commit -m "chore(backend): add PostgreSQL docker compose with identity database"
```

Kiểm tra `git status`: `base-backend/.env` không xuất hiện (đã ignore).

**Acceptance Criteria:** container healthy; `identity_user` đăng nhập được vào `identity_db` và không phải superuser; thiếu biến bắt buộc thì Compose báo lỗi rõ.
**Definition of Done:** AC đạt; `.env` không bị commit; đã commit.

---

### Task 4: Identity – JPA, Flyway, profile và Testcontainers

**Mục tiêu:** Identity kết nối PostgreSQL, Flyway áp dụng migration mẫu, Hibernate `validate`, test tích hợp chạy trên PostgreSQL thật qua Testcontainers.

**Files:**
- Modify: `base-backend/services/identity-service/pom.xml`, `.../src/main/resources/application.yml`
- Create: `.../src/main/resources/application-local.yml`, `.../src/main/resources/db/migration/V1__initial_schema.sql`
- Create: `.../src/test/resources/application-test.yml`, `.../src/test/java/com/transportation/identity/TestcontainersConfiguration.java`, `.../src/test/java/com/transportation/identity/DatabaseIntegrationTest.java`
- Modify: `.../src/test/java/com/transportation/identity/IdentityServiceApplicationTests.java`

**Interfaces:**
- Consumes: database `identity_db`, user `identity_user` (Task 3).
- Produces:
  - Dependency thêm: `spring-boot-starter-data-jpa`, starter Flyway của Boot 4 (`spring-boot-starter-flyway`) + `flyway-database-postgresql`, `postgresql` (runtime); test: `spring-boot-testcontainers`, Testcontainers PostgreSQL (TC 2: `org.testcontainers:testcontainers-postgresql`), `org.testcontainers:testcontainers-junit-jupiter`
  - `application.yml`: `spring.profiles.default: local`; `spring.jpa.hibernate.ddl-auto: validate`; `spring.jpa.open-in-view: false`; `spring.jpa.properties.hibernate.jdbc.time_zone: UTC`; `spring.jackson.time-zone: UTC`
  - `application-local.yml`: `spring.datasource.url: ${IDENTITY_DB_URL:jdbc:postgresql://localhost:5432/identity_db}`, `username: ${IDENTITY_DB_USERNAME:identity_user}`, `password: ${IDENTITY_DB_PASSWORD}` (không có mặc định)
  - `TestcontainersConfiguration`: `@TestConfiguration(proxyBeanMethods = false)` với bean `@ServiceConnection PostgreSQLContainer postgresContainer()` image `postgres:19-alpine`
  - Mọi `@SpringBootTest` của identity dùng `@ActiveProfiles("test")` và `@Import(TestcontainersConfiguration.class)`

- [ ] **Step 1: Viết test thất bại** — `DatabaseIntegrationTest`

```java
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(TestcontainersConfiguration.class)
class DatabaseIntegrationTest {
    @Autowired JdbcTemplate jdbc;
    @Autowired MockMvc mvc;

    @Test
    void flywayAppliesBaselineMigration() {
        Boolean success = jdbc.queryForObject(
            "select success from flyway_schema_history where version = '1'", Boolean.class);
        assertThat(success).isTrue();
    }

    @Value("${spring.jpa.hibernate.ddl-auto}") String ddlAuto;

    @Test
    void hibernateOnlyValidatesSchema() {
        assertThat(ddlAuto).isEqualTo("validate");
    }

    @Test
    void healthIsUpWithDatabase() throws Exception {
        mvc.perform(get("/actuator/health"))
           .andExpect(status().isOk())
           .andExpect(jsonPath("$.status").value("UP"));
    }

    @Test
    void onlyHealthEndpointIsExposed() throws Exception {
        mvc.perform(get("/actuator/env")).andExpect(status().isNotFound());
    }
}
```

`IdentityServiceApplicationTests` thêm `@ActiveProfiles("test")` và `@Import(TestcontainersConfiguration.class)`.

- [ ] **Step 2: Chạy để thấy fail**

Run: `.\mvnw.cmd -pl services/identity-service verify`
Expected: FAIL (thiếu dependency hoặc bảng `flyway_schema_history`).

- [ ] **Step 3: Thêm dependency, cấu hình và migration theo Interfaces**

`V1__initial_schema.sql` chỉ chứa chú thích: schema của identity bắt đầu ở đây, bảng nghiệp vụ được thêm bằng migration mới từ Sprint 1. Không tạo bảng nghiệp vụ. (MockMvc trong Boot 4 nằm ở module test của webmvc; dùng đúng package của phiên bản đã cài.)

- [ ] **Step 4: Chạy để thấy pass**

Run: `.\mvnw.cmd -pl services/identity-service verify`
Expected: `BUILD SUCCESS`, 5 test pass (Docker phải đang chạy).

- [ ] **Step 5: Chạy local với database từ Task 3**

```powershell
$env:IDENTITY_DB_PASSWORD = '<giá trị trong .env>'
.\mvnw.cmd -pl services/identity-service spring-boot:run
```

Expected: log có `Successfully applied 1 migration` (lần đầu) và `/actuator/health` = UP. Chạy lại lần hai: không áp dụng migration mới. Không đặt `IDENTITY_DB_PASSWORD` → app dừng với lỗi kết nối rõ ràng.

- [ ] **Step 6: Commit**

```powershell
git add -- base-backend/services/identity-service
git commit -m "feat(identity): add JPA, Flyway baseline and Testcontainers integration tests"
```

**Acceptance Criteria:** migration V1 áp dụng trên cả PostgreSQL local và Testcontainers; `ddl-auto: validate`; test không cần PostgreSQL đang chạy sẵn trên máy (chỉ cần Docker); không có mật khẩu trong repo.
**Definition of Done:** AC đạt; test pass; đã commit.

---

### Task 5: Identity – Request ID và logging

**Mục tiêu:** Mọi request vào identity có request ID hợp lệ trong MDC và response header; log có tên service và request ID; MDC được xóa sau request.

**Files:**
- Create: `.../identity/common/web/RequestIdFilter.java`, `.../src/test/java/com/transportation/identity/common/web/RequestIdFilterTest.java`
- Modify: `.../src/main/resources/application.yml`

**Interfaces:**
- Produces:
  - `public final class RequestIdFilter extends OncePerRequestFilter` (`@Component`, `@Order(Ordered.HIGHEST_PRECEDENCE)`)
  - Hằng số public: `HEADER = "X-Request-Id"`, `MDC_KEY = "requestId"`; mẫu hợp lệ `^[A-Za-z0-9._-]{1,64}$`
  - Sau filter: `MDC.get("requestId")` là `null`
  - Log pattern: `logging.pattern.level: "%5p [${spring.application.name:},%X{requestId:-}]"`

- [ ] **Step 1: Viết test thất bại** — `RequestIdFilterTest` (unit, không khởi động Spring)

```java
class RequestIdFilterTest {
    static final Pattern UUID_RE = Pattern.compile(
        "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}");
    final RequestIdFilter filter = new RequestIdFilter();

    String run(String incoming, AtomicReference<String> seenInMdc) throws Exception {
        var req = new MockHttpServletRequest("GET", "/x");
        if (incoming != null) req.addHeader("X-Request-Id", incoming);
        var res = new MockHttpServletResponse();
        filter.doFilter(req, res, (rq, rs) -> seenInMdc.set(MDC.get("requestId")));
        return res.getHeader("X-Request-Id");
    }

    @Test
    void generatesUuidWhenMissing() throws Exception {
        var seen = new AtomicReference<String>();
        String id = run(null, seen);
        assertThat(id).matches(UUID_RE);
        assertThat(seen.get()).isEqualTo(id);
    }

    @Test
    void keepsValidIncomingId() throws Exception {
        assertThat(run("abc-123.X_y", new AtomicReference<>())).isEqualTo("abc-123.X_y");
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "bad value", "line\nbreak", "<script>"})
    void replacesInvalidId(String bad) throws Exception {
        assertThat(run(bad, new AtomicReference<>())).matches(UUID_RE);
    }

    @Test
    void replacesTooLongId() throws Exception {
        assertThat(run("a".repeat(65), new AtomicReference<>())).matches(UUID_RE);
        assertThat(run("a".repeat(10_000), new AtomicReference<>())).matches(UUID_RE);
    }

    @Test
    void clearsMdcAfterRequestEvenWhenChainThrows() {
        var req = new MockHttpServletRequest("GET", "/x");
        var res = new MockHttpServletResponse();
        assertThatThrownBy(() -> filter.doFilter(req, res, (rq, rs) -> { throw new ServletException("boom"); }))
            .isInstanceOf(ServletException.class);
        assertThat(MDC.get("requestId")).isNull();
    }
}
```

- [ ] **Step 2: Chạy để thấy fail**

Run: `.\mvnw.cmd -pl services/identity-service test -Dtest=RequestIdFilterTest`
Expected: FAIL (không tìm thấy `RequestIdFilter`).

- [ ] **Step 3: Implement `RequestIdFilter` và log pattern theo Interfaces** (đặt MDC và response header trước khi gọi chain; `MDC.remove` trong `finally`).

- [ ] **Step 4: Chạy để thấy pass**

Run: `.\mvnw.cmd -pl services/identity-service verify`
Expected: `BUILD SUCCESS`, toàn bộ test pass.

- [ ] **Step 5: Kiểm tra log thật**

Chạy app local, `curl -H "X-Request-Id: demo-1" http://localhost:8081/actuator/health -i`.
Expected: response header `X-Request-Id: demo-1`; dòng log của request (bật `logging.level.org.springframework.web: DEBUG` tạm thời nếu cần) có `[identity-service,demo-1]`.

- [ ] **Step 6: Commit**

```powershell
git add -- base-backend/services/identity-service
git commit -m "feat(identity): add X-Request-Id filter and MDC logging pattern"
```

**Acceptance Criteria:** ID hợp lệ được giữ, thiếu hoặc không hợp lệ thì tạo UUID; header luôn có trong response; MDC sạch sau request kể cả khi lỗi; log có tên service và request ID.
**Definition of Done:** AC đạt; test pass; đã commit.

---

### Task 6: Identity – Problem Details, mã lỗi và validation

**Mục tiêu:** Mọi lỗi của identity trả RFC 9457 Problem Details thống nhất, có `code`, `requestId`, `errors` cho validation (422); không lộ thông tin nội bộ.

**Files:**
- Create: `.../identity/common/error/ApiException.java`, `ErrorCodes.java`, `ValidationError.java`, `GlobalExceptionHandler.java`
- Create (test): `.../src/test/java/com/transportation/identity/common/error/ErrorProbeController.java`, `GlobalExceptionHandlerTest.java`
- Modify: `.../src/main/resources/application.yml`

**Interfaces:**
- Consumes: `RequestIdFilter.MDC_KEY` (Task 5).
- Produces:
  - `public class ApiException extends RuntimeException` với constructor `ApiException(HttpStatusCode status, String code, String detail)` và getter `status()`, `code()`. Dùng cho lỗi nghiệp vụ từ Sprint 1 (ví dụ 409 `EMAIL_ALREADY_EXISTS`).
  - `public final class ErrorCodes` với hằng số `VALIDATION_ERROR`, `MALFORMED_REQUEST`, `NOT_FOUND`, `METHOD_NOT_ALLOWED`, `INTERNAL_ERROR`
  - `public record ValidationError(String field, String message)`
  - `@RestControllerAdvice GlobalExceptionHandler`: mọi response có `code`, `requestId` (từ MDC), `instance` (request URI), `Content-Type: application/problem+json`
  - `application.yml`: `spring.mvc.problemdetails.enabled: true`

**Bảng ánh xạ (cố định):**

| Exception | Status | `code` | `title` | `detail` |
|---|---|---|---|---|
| `MethodArgumentNotValidException`, `HandlerMethodValidationException` | 422 | `VALIDATION_ERROR` | `Validation Failed` | `One or more fields are invalid.` + `errors[]` |
| `HttpMessageNotReadableException` | 400 | `MALFORMED_REQUEST` | `Bad Request` | `Request body is malformed or unreadable.` |
| `NoResourceFoundException` | 404 | `NOT_FOUND` | `Not Found` | `Resource not found.` |
| `HttpRequestMethodNotSupportedException` | 405 | `METHOD_NOT_ALLOWED` | `Method Not Allowed` | `HTTP method is not supported for this resource.` |
| `ApiException` | `status()` | `code()` | reason phrase của status | `detail` của exception |
| `Exception` (còn lại) | 500 | `INTERNAL_ERROR` | `Internal Server Error` | `An unexpected error occurred.` (log ERROR kèm stack trace) |

- [ ] **Step 1: Viết controller chỉ dùng cho test** — `ErrorProbeController` (`src/test`, `@RestController @RequestMapping("/test/errors")`):
  - `POST /validation` nhận `@Valid @RequestBody ProbeRequest` với `record ProbeRequest(@NotBlank @Email String email, @NotBlank String name)`
  - `GET /conflict` ném `new ApiException(HttpStatus.CONFLICT, "SEAT_ALREADY_HELD", "Seat is already held.")`
  - `GET /boom` ném `new IllegalStateException("SELECT * FROM users WHERE password = 'x'")`

- [ ] **Step 2: Viết test thất bại** — `GlobalExceptionHandlerTest` (`@SpringBootTest @AutoConfigureMockMvc @ActiveProfiles("test") @Import({TestcontainersConfiguration.class, ErrorProbeController.class})`)

```java
@Test
void validationErrorsReturn422WithFieldErrors() throws Exception {
    mvc.perform(post("/test/errors/validation").contentType(APPLICATION_JSON)
            .content("{\"email\":\"not-an-email\",\"name\":\"\"}"))
       .andExpect(status().isUnprocessableEntity())
       .andExpect(content().contentTypeCompatibleWith("application/problem+json"))
       .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"))
       .andExpect(jsonPath("$.title").value("Validation Failed"))
       .andExpect(jsonPath("$.instance").value("/test/errors/validation"))
       .andExpect(jsonPath("$.errors[*].field", containsInAnyOrder("email", "name")))
       .andExpect(jsonPath("$.requestId").isNotEmpty());
}

@Test
void malformedJsonReturns400() throws Exception {
    mvc.perform(post("/test/errors/validation").contentType(APPLICATION_JSON).content("{not json"))
       .andExpect(status().isBadRequest())
       .andExpect(jsonPath("$.code").value("MALFORMED_REQUEST"));
}

@Test
void apiExceptionKeepsItsStatusAndCode() throws Exception {
    mvc.perform(get("/test/errors/conflict"))
       .andExpect(status().isConflict())
       .andExpect(jsonPath("$.code").value("SEAT_ALREADY_HELD"))
       .andExpect(jsonPath("$.detail").value("Seat is already held."));
}

@Test
void unknownPathReturns404Problem() throws Exception {
    mvc.perform(get("/test/errors/does-not-exist"))
       .andExpect(status().isNotFound())
       .andExpect(content().contentTypeCompatibleWith("application/problem+json"))
       .andExpect(jsonPath("$.code").value("NOT_FOUND"));
}

@Test
void wrongMethodReturns405() throws Exception {
    mvc.perform(delete("/test/errors/conflict"))
       .andExpect(status().isMethodNotAllowed())
       .andExpect(jsonPath("$.code").value("METHOD_NOT_ALLOWED"));
}

@Test
void unexpectedErrorHidesInternalDetails() throws Exception {
    mvc.perform(get("/test/errors/boom"))
       .andExpect(status().isInternalServerError())
       .andExpect(jsonPath("$.code").value("INTERNAL_ERROR"))
       .andExpect(jsonPath("$.detail").value("An unexpected error occurred."))
       .andExpect(content().string(not(containsString("SELECT"))))
       .andExpect(content().string(not(containsString("IllegalStateException"))));
}

@Test
void requestIdInBodyMatchesHeader() throws Exception {
    mvc.perform(get("/test/errors/conflict").header("X-Request-Id", "probe-42"))
       .andExpect(header().string("X-Request-Id", "probe-42"))
       .andExpect(jsonPath("$.requestId").value("probe-42"));
}
```

- [ ] **Step 3: Chạy để thấy fail**

Run: `.\mvnw.cmd -pl services/identity-service test -Dtest=GlobalExceptionHandlerTest`
Expected: FAIL (thiếu `ApiException` / handler).

- [ ] **Step 4: Implement các class theo Interfaces và bảng ánh xạ**

`GlobalExceptionHandler` kế thừa `ResponseEntityExceptionHandler` để giữ ánh xạ mặc định của Spring cho các exception framework khác, và override để gắn `code`/`requestId`. Validation trả 422 thay vì 400 mặc định.

- [ ] **Step 5: Chạy để thấy pass**

Run: `.\mvnw.cmd -pl services/identity-service verify`
Expected: `BUILD SUCCESS`.

- [ ] **Step 6: Commit**

```powershell
git add -- base-backend/services/identity-service
git commit -m "feat(identity): add Problem Details error handling with error codes and 422 validation"
```

**Acceptance Criteria:** đúng bảng ánh xạ; mọi lỗi có `application/problem+json`, `code`, `requestId`, `instance`; 500 không lộ message hay tên exception; endpoint test không có trong code production.
**Definition of Done:** AC đạt; test pass; đã commit.

---

### Task 7: Gateway – Routing, Request ID và health

**Mục tiêu:** Gateway (8080) định tuyến `/api/auth/**` và `/api/users/**` tới identity giữ nguyên đường dẫn; `/api/health/identity` được viết lại thành `/actuator/health` của identity; gateway đảm bảo `X-Request-Id` hợp lệ đi tới upstream và có trong response.

**Files:**
- Modify: `base-backend/api-gateway/src/main/resources/application.yml`
- Create: `.../gateway/web/RequestIdWebFilter.java`
- Create (test): `.../src/test/java/com/transportation/gateway/StubUpstream.java`, `.../src/test/java/com/transportation/gateway/RoutingTest.java`, `.../src/test/resources/application-test.yml`

**Interfaces:**
- Produces:
  - `application.yml` (property prefix của Gateway Server WebFlux: `spring.cloud.gateway.server.webflux.*`; nếu phiên bản dùng prefix khác thì theo tài liệu):
    - route `identity-health`: `uri: ${IDENTITY_SERVICE_URL:http://localhost:8081}`, `Path=/api/health/identity`, filter `SetPath=/actuator/health`
    - route `identity`: cùng `uri`, `Path=/api/auth/**,/api/users/**`, không rewrite
    - Mỗi resource mới của identity về sau thêm vào predicate `Path` của route này
    - `httpclient.connect-timeout: 2000`, `httpclient.response-timeout: 10s`
  - `public final class RequestIdWebFilter implements WebFilter, Ordered` (`@Component`, order `Ordered.HIGHEST_PRECEDENCE`): hằng số `HEADER = "X-Request-Id"`, `ATTRIBUTE = "requestId"`, cùng mẫu hợp lệ như identity; ghi ID vào request header gửi đi (mutate), response header, exchange attribute `requestId`, và Reactor Context key `requestId`; ghi **một dòng access log** mỗi request gồm method, path, status, thời gian và request ID (đặt MDC tạm thời quanh lệnh log, xóa ngay sau đó)
  - Test helper `StubUpstream` (`AutoCloseable`): bọc `com.sun.net.httpserver.HttpServer` của JDK (không thêm dependency), cổng ngẫu nhiên; ghi lại `lastPath()` và `lastHeader(String)` (đều `null` khi chưa nhận request); `reset()` gọi trong `@BeforeEach`; trả status/body cấu hình được; có thể cấu hình độ trễ

- [ ] **Step 1: Viết test thất bại** — `RoutingTest` (`@SpringBootTest(webEnvironment = RANDOM_PORT)`, `@AutoConfigureWebTestClient`, `@ActiveProfiles("test")`, `@DynamicPropertySource` đặt `IDENTITY_SERVICE_URL` = địa chỉ `StubUpstream`)

```java
@ParameterizedTest
@ValueSource(strings = {"/api/auth/ping", "/api/users/ping"})
void forwardsIdentityResourcesUnchanged(String path) {
    upstream.respond(200, "{\"ok\":true}");
    client.get().uri(path).exchange().expectStatus().isOk()
          .expectBody().jsonPath("$.ok").isEqualTo(true);
    assertThat(upstream.lastPath()).isEqualTo(path);
}

@Test
void servicePrefixedPathIsNotRouted() {
    client.get().uri("/api/identity/users").exchange().expectStatus().isNotFound();
    assertThat(upstream.lastPath()).isNull();
}

@Test
void rewritesIdentityHealthToActuator() {
    upstream.respond(200, "{\"status\":\"UP\"}");
    client.get().uri("/api/health/identity").exchange().expectStatus().isOk();
    assertThat(upstream.lastPath()).isEqualTo("/actuator/health");
}

@Test
void propagatesValidRequestId() {
    upstream.respond(200, "{}");
    client.get().uri("/api/users/ping").header("X-Request-Id", "abc-123").exchange()
          .expectHeader().valueEquals("X-Request-Id", "abc-123");
    assertThat(upstream.lastHeader("X-Request-Id")).isEqualTo("abc-123");
}

@Test
void generatesRequestIdWhenMissingAndSendsSameIdUpstream() {
    upstream.respond(200, "{}");
    String id = client.get().uri("/api/users/ping").exchange()
          .returnResult(String.class).getResponseHeaders().getFirst("X-Request-Id");
    assertThat(id).matches(UUID_RE);
    assertThat(upstream.lastHeader("X-Request-Id")).isEqualTo(id);
}

@ParameterizedTest
@ValueSource(strings = {"bad value", "<script>"})
void replacesInvalidRequestId(String bad) {
    upstream.respond(200, "{}");
    client.get().uri("/api/users/ping").header("X-Request-Id", bad).exchange()
          .expectHeader().value("X-Request-Id", v -> assertThat(v).matches(UUID_RE));
}

@Test
void replacesOversizedRequestId() {
    upstream.respond(200, "{}");
    client.get().uri("/api/users/ping").header("X-Request-Id", "a".repeat(10_000)).exchange()
          .expectHeader().value("X-Request-Id", v -> assertThat(v).matches(UUID_RE));
}

@Test
void upstreamErrorsPassThroughUnchanged() {
    upstream.respond(422, "{\"code\":\"VALIDATION_ERROR\"}", "application/problem+json");
    client.get().uri("/api/users/ping").exchange()
          .expectStatus().isEqualTo(422)
          .expectBody().jsonPath("$.code").isEqualTo("VALIDATION_ERROR");
}

@Test
void gatewayHealthIsUp() {
    client.get().uri("/actuator/health").exchange().expectStatus().isOk()
          .expectBody().jsonPath("$.status").isEqualTo("UP");
}
```

(Trường hợp header chứa ký tự xuống dòng bị HTTP client chặn từ phía gửi nên không kiểm được qua WebTestClient; logic từ chối đã được kiểm ở identity Task 5 và gateway dùng cùng mẫu regex.)

- [ ] **Step 2: Chạy để thấy fail**

Run: `.\mvnw.cmd -pl api-gateway test -Dtest=RoutingTest`
Expected: FAIL (chưa có route; header không có).

- [ ] **Step 3: Implement routes và `RequestIdWebFilter` theo Interfaces**

- [ ] **Step 4: Chạy để thấy pass**

Run: `.\mvnw.cmd -pl api-gateway verify`
Expected: `BUILD SUCCESS`.

- [ ] **Step 5: Commit**

```powershell
git add -- base-backend/api-gateway
git commit -m "feat(gateway): route identity resources, rewrite identity health and propagate X-Request-Id"
```

**Acceptance Criteria:** `/api/auth/**` và `/api/users/**` định tuyến đúng và không đổi path; `/api/identity/**` không được định tuyến; health qua `/api/health/identity`; request ID hợp lệ được giữ, thiếu hoặc không hợp lệ thì tạo mới, cùng một ID ở upstream và response; lỗi của service đi qua gateway nguyên vẹn; access log có request ID.
**Definition of Done:** AC đạt; test pass; đã commit.

---

### Task 8: Gateway – Chuẩn hóa lỗi tại gateway

**Mục tiêu:** Lỗi phát sinh tại chính gateway (không có route, upstream không khả dụng, upstream quá thời gian, lỗi bất ngờ) trả Problem Details có `code` và `requestId`.

**Files:**
- Create: `.../gateway/error/GatewayErrorCodes.java`, `.../gateway/error/GatewayErrorHandler.java`
- Create (test): `.../src/test/java/com/transportation/gateway/GatewayErrorsTest.java`, `.../src/test/java/com/transportation/gateway/UpstreamTimeoutTest.java`

**Interfaces:**
- Consumes: exchange attribute `requestId` (Task 7), `StubUpstream` (Task 7).
- Produces:
  - `public final class GatewayErrorCodes`: `ROUTE_NOT_FOUND`, `METHOD_NOT_ALLOWED`, `BAD_REQUEST`, `SERVICE_UNAVAILABLE`, `GATEWAY_TIMEOUT`, `INTERNAL_ERROR`
  - `GatewayErrorHandler implements ErrorWebExceptionHandler`, `@Order(-2)` (trước handler mặc định của Boot); body Problem Details JSON với `type`, `title`, `status`, `detail`, `instance`, `code`, `requestId`; `Content-Type: application/problem+json`; giữ header `X-Request-Id`

**Bảng ánh xạ (cố định):**

| Nguyên nhân | Status | `code` | `detail` |
|---|---|---|---|
| Không có route (404 từ dispatcher) | 404 | `ROUTE_NOT_FOUND` | `No route matches this path.` |
| Không kết nối được upstream (`ConnectException`, connect timeout) | 503 | `SERVICE_UNAVAILABLE` | `The upstream service is unavailable.` |
| Upstream quá `response-timeout` | 504 | `GATEWAY_TIMEOUT` | `The upstream service did not respond in time.` |
| `ResponseStatusException` 405 | 405 | `METHOD_NOT_ALLOWED` | `HTTP method is not supported for this resource.` |
| `ResponseStatusException` 4xx khác | status của exception | `BAD_REQUEST` | reason phrase của status |
| `ResponseStatusException` ≥ 500 | status của exception | `INTERNAL_ERROR` | `An unexpected error occurred.` |
| Lỗi còn lại | 500 | `INTERNAL_ERROR` | `An unexpected error occurred.` |

- [ ] **Step 1: Viết test thất bại** — `GatewayErrorsTest`

```java
@Test
void unknownRouteReturns404Problem() {
    var result = client.get().uri("/api/unknown").exchange()
        .expectStatus().isNotFound()
        .expectHeader().contentTypeCompatibleWith("application/problem+json")
        .expectBody()
        .jsonPath("$.code").isEqualTo("ROUTE_NOT_FOUND")
        .jsonPath("$.instance").isEqualTo("/api/unknown")
        .jsonPath("$.requestId").isNotEmpty()
        .returnResult();
    String header = result.getResponseHeaders().getFirst("X-Request-Id");
    assertThat(new String(result.getResponseBodyContent())).contains(header);
}

@Test
void upstreamDownReturns503ProblemWithoutInternalDetails() {
    // IDENTITY_SERVICE_URL trỏ tới một cổng vừa mở rồi đóng (không có gì lắng nghe)
    client.get().uri("/api/users/ping").exchange()
        .expectStatus().isEqualTo(503)
        .expectHeader().contentTypeCompatibleWith("application/problem+json")
        .expectBody()
        .jsonPath("$.code").isEqualTo("SERVICE_UNAVAILABLE")
        .jsonPath("$.detail").isEqualTo("The upstream service is unavailable.")
        .consumeWith(r -> assertThat(new String(r.getResponseBody())).doesNotContainIgnoringCase("connection refused"));
}
```

`UpstreamTimeoutTest` (property riêng `spring.cloud.gateway.server.webflux.httpclient.response-timeout=500ms`, `StubUpstream` trễ 2 giây):

```java
@Test
void slowUpstreamReturns504Problem() {
    client.get().uri("/api/users/ping").exchange()
        .expectStatus().isEqualTo(504)
        .expectBody().jsonPath("$.code").isEqualTo("GATEWAY_TIMEOUT");
}
```

- [ ] **Step 2: Chạy để thấy fail**

Run: `.\mvnw.cmd -pl api-gateway test -Dtest=GatewayErrorsTest,UpstreamTimeoutTest`
Expected: FAIL (body mặc định không phải Problem Details có `code`).

- [ ] **Step 3: Implement `GatewayErrorCodes` và `GatewayErrorHandler` theo bảng ánh xạ** (log WARN cho 503/504, ERROR kèm stack cho 500; không đưa message của exception vào body).

- [ ] **Step 4: Chạy để thấy pass**

Run: `.\mvnw.cmd verify` (toàn reactor)
Expected: `BUILD SUCCESS`.

- [ ] **Step 5: Commit**

```powershell
git add -- base-backend/api-gateway
git commit -m "feat(gateway): normalize gateway errors as Problem Details"
```

**Acceptance Criteria:** 404/503/504/500 tại gateway đều là Problem Details có `code`, `requestId` khớp header; không lộ chi tiết kết nối; lỗi từ service vẫn đi qua nguyên vẹn (test Task 7 vẫn pass).
**Definition of Done:** AC đạt; toàn reactor pass; đã commit.

---

### Task 9: CI backend, README và kiểm tra end-to-end

**Mục tiêu:** Có `backend.yml`; README hướng dẫn chạy local, biến môi trường, migration và test; kiểm tra thủ công toàn tuyến frontend → gateway → identity → PostgreSQL.

**Files:**
- Create: `.github/workflows/backend.yml`, `base-backend/README.md`, `README.md` (gốc repo)

**Interfaces:**
- Consumes: mọi task trước.

- [ ] **Step 1: Viết `backend.yml`**

- `name: Backend CI`
- `on.push.branches` và `on.pull_request.branches`: `[main, base]`; `paths`: `base-backend/**`, `.github/workflows/backend.yml`
- Job `verify` trên `ubuntu-latest` (có sẵn Docker cho Testcontainers), `defaults.run.working-directory: base-backend`
- Steps: `actions/checkout`; `actions/setup-java` với `distribution: temurin`, `java-version: '21'`, `cache: maven`; `./mvnw -B clean verify`
- Major version mới nhất của các action.

Run: `python -c "import yaml; yaml.safe_load(open('.github/workflows/backend.yml',encoding='utf-8')); print('ok')"` → `ok`.

- [ ] **Step 2: Viết `base-backend/README.md`** (tiếng Việt): yêu cầu (Java 21, Docker); khởi động PostgreSQL (`Copy-Item .env.example .env`, `docker compose up -d`); chạy identity và gateway (lệnh `mvnw` + đặt `IDENTITY_DB_PASSWORD`; hoặc IntelliJ run configuration với biến môi trường); bảng biến môi trường (`POSTGRES_PORT`, `POSTGRES_PASSWORD`, `IDENTITY_DB_PASSWORD`, `IDENTITY_DB_URL`, `IDENTITY_DB_USERNAME`, `IDENTITY_SERVICE_URL`); cổng (gateway 8080, identity 8081, PostgreSQL 5432); quy ước API và lỗi (bảng mã lỗi của identity và gateway, định dạng Problem Details, request ID, UUID, ISO-8601 UTC, tiền VND nguyên, pagination contract theo Design §7.6); migration (thêm file `V{n}__mo_ta.sql`, không sửa migration đã áp dụng; xem trạng thái bằng bảng `flyway_schema_history`); test (`.\mvnw.cmd verify`, cần Docker); cấu trúc package theo feature (`api/domain/infra/common`) và nguyên tắc không có module dùng chung; bảng route theo resource và cách thêm resource mới vào gateway; ghi chú request ID của gateway chỉ có trong access log.

- [ ] **Step 3: Viết `README.md` gốc repo**: một đoạn giới thiệu, bảng thư mục (`base-frontend/`, `base-backend/`, `docs/`), link tới hai README con và tới Design.

- [ ] **Step 4: Kiểm tra end-to-end thủ công**

```powershell
cd base-backend; docker compose up -d
# terminal 1
$env:IDENTITY_DB_PASSWORD='<.env>'; .\mvnw.cmd -pl services/identity-service spring-boot:run
# terminal 2
.\mvnw.cmd -pl api-gateway spring-boot:run
# terminal 3 (base-frontend)
npm run dev
```

Expected:
- `curl -i http://localhost:8080/api/health/identity` → 200 `{"status":"UP"}` và header `X-Request-Id`.
- `curl -i http://localhost:5173/api/health/identity` (qua Vite proxy) → giống trên.
- `curl -i http://localhost:8080/api/unknown` → 404 `ROUTE_NOT_FOUND`.
- Dừng identity, gọi lại health → 503 `SERVICE_UNAVAILABLE`.
- `docker compose stop postgres` khi identity đang chạy → health qua gateway trả 503 với `status: DOWN`.
- Log của gateway và identity cho cùng một request có chung request ID.

Dừng mọi tiến trình đã khởi động.

- [ ] **Step 5: Kiểm tra toàn bộ**

Run: `.\mvnw.cmd clean verify` (trong `base-backend/`) và `npm run verify` (trong `base-frontend/`)
Expected: cả hai thành công.

- [ ] **Step 6: Commit**

```powershell
git add -- .github/workflows/backend.yml base-backend/README.md README.md
git commit -m "docs: add backend CI workflow and READMEs"
```

**Acceptance Criteria:** `backend.yml` hợp lệ và lọc đúng thư mục; README đủ các mục ở Design §17 "CI & Documentation"; kiểm tra end-to-end đạt mọi Expected.
**Definition of Done:** AC đạt; đã commit.

---

### Task 10: Push và xác nhận CI trên GitHub

**Mục tiêu:** Hai workflow chạy xanh trên GitHub cho branch chứa Backend Base.

> Push là thao tác ra bên ngoài: **chỉ làm khi bạn đồng ý ở thời điểm thực thi.**

- [ ] **Step 1: Push branch** (không force): `git push origin <branch>`
- [ ] **Step 2: Theo dõi workflow**: `gh run list --branch <branch>` rồi `gh run watch <id>` (hoặc tab Actions). Expected: `Frontend CI` và `Backend CI` đều `success`. Commit đầu tiên chạm cả hai thư mục nên cả hai workflow cùng chạy.
- [ ] **Step 3: Kiểm tra path filter**: một commit chỉ sửa `base-backend/README.md` chỉ kích hoạt `Backend CI` (có thể kiểm bằng commit tài liệu nhỏ tiếp theo, không bắt buộc tạo commit riêng).

**Acceptance Criteria:** hai workflow xanh trên GitHub.
**Definition of Done:** Design §17 "CI chạy thành công" đạt.

---

## Đối chiếu với Design §17 (Definition of Done)

| Mục | Task |
|---|---|
| `base-backend/`, parent POM, Maven Wrapper, Java 21, version tập trung | 2 |
| `api-gateway` (WebFlux), `identity-service` (MVC), chạy độc lập, health endpoint | 2, 7 |
| Gateway định tuyến tới Identity | 7, 9 |
| API conventions | 6, 9 (README) |
| Problem Details, custom error code, validation format, HTTP status mapping | 6, 8 |
| Request ID, MDC | 5, 7 |
| PostgreSQL Compose, database/user riêng | 3 |
| Flyway, migration mẫu, `ddl-auto: validate` | 4 |
| Logging chuẩn, Jakarta Validation | 5, 6 |
| JUnit 5, Spring Boot Test, Testcontainers, test pass | 2, 4–8 |
| `backend.yml`, path filtering | 9 |
| CI chạy thành công | 10 |
| README local dev, environment variables, migration và testing | 9 |

## Definition of Done (toàn plan)

- Mọi checkbox của Task 1–10 đã đánh dấu; mọi Acceptance Criteria đạt với bằng chứng thật (output lệnh đã đọc).
- `.\mvnw.cmd clean verify` và `npm run verify` thành công; hai workflow GitHub xanh.
- Mỗi task một commit (hoặc vài commit) với message rõ ràng; `git status` sạch; không commit `.env`, `target/`, mật khẩu.
- Mọi điểm lệch khỏi plan được ghi lại (commit message hoặc README).

## Rủi ro và điểm cần lưu ý

| Rủi ro | Ảnh hưởng | Cách xử lý |
|---|---|---|
| Spring Cloud 2026.0 chưa hỗ trợ Boot 4.2 | Không khởi động được gateway | Task 2 Step 1 kiểm tra; dùng bản Boot được hỗ trợ |
| Boot 4 tách module (starter Flyway, MockMvc, WebTestClient nằm ở module riêng) | Thiếu auto-configuration, test không biên dịch | Thêm đúng starter/test module theo tài liệu Boot 4; đều là thành phần của Spring Boot, không phải dependency mới |
| Testcontainers 2 đổi tên artifact và package | Không tìm thấy class | Dùng tên mới (`testcontainers-postgresql`, package `org.testcontainers.postgresql`) |
| Property của Gateway Server WebFlux đổi prefix | Route không được nạp, test Task 7 fail | Theo tài liệu Spring Cloud Gateway của phiên bản đã cài |
| MDC trong WebFlux không tự lan truyền giữa các thread | Log nội bộ của gateway thiếu request ID | Base chỉ cam kết access log của gateway có request ID (Task 7); lan truyền MDC đầy đủ cần context-propagation/tracing, thuộc Future Integration |
| `mvnw` mất quyền thực thi khi commit từ Windows | CI báo `Permission denied` | `git update-index --chmod=+x base-backend/mvnw` (Task 2) |
| `mvnw.cmd` bị chuyển sang LF | Chạy lỗi trên Windows | `.gitattributes` `*.cmd text eol=crlf` (Task 1) |
| Docker không chạy khi test | Testcontainers fail | README ghi rõ; CI dùng runner có Docker |
| Script init của PostgreSQL chỉ chạy khi volume trống | Đổi mật khẩu trong `.env` không có tác dụng | README hướng dẫn `docker compose down -v` để tạo lại (mất dữ liệu local) |
| Cổng 5432/8080/8081 bị chiếm | App không khởi động | `POSTGRES_PORT` cấu hình được; README ghi cách đổi cổng |
