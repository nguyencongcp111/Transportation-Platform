# Transportation Platform – Backend Base Design

**Version:** 1.1  
**Status:** Approved for implementation  
**Backend Stack:** Java 21, Spring Boot 4.2, Spring Cloud Gateway, Maven  
**Architecture:** Microservices – Monorepo  
**Development Model:** Solo Developer, Agile Scrum

---

## 1. Project Overview

### 1.1. Giới thiệu

Transportation Platform là nền tảng vận tải đa phương thức điều phối theo thời gian thực, hỗ trợ người dùng tìm kiếm, so sánh và sử dụng nhiều loại hình vận tải như xe buýt, xe khách, limousine, tàu hỏa, metro và taxi.

Backend được xây dựng theo kiến trúc Microservices nhằm phân tách trách nhiệm nghiệp vụ, quyền sở hữu dữ liệu và khả năng triển khai độc lập của từng service.

Dự án được phát triển theo mô hình Solo Developer. Vì vậy, kiến trúc cần cân bằng giữa khả năng mở rộng lâu dài và chi phí phát triển, vận hành ở giai đoạn đầu.

### 1.2. Mục tiêu của Backend Base

Backend Base Foundation cung cấp nền tảng kỹ thuật thống nhất để phát triển các microservice trong những Sprint tiếp theo.

Các mục tiêu chính:

- Thiết lập cấu trúc backend trong monorepo.
- Chuẩn hóa Maven và Spring Boot.
- Xây dựng API Gateway và Identity Service ở mức khung.
- Chuẩn hóa API conventions và error handling.
- Thiết lập PostgreSQL và database migration.
- Chuẩn hóa configuration, logging và validation.
- Thiết lập unit testing và integration testing.
- Chuẩn bị Docker Compose và CI cho backend.

### 1.3. Phạm vi

**In Scope**

- `api-gateway`: ứng dụng Spring Cloud Gateway, định tuyến API và xử lý request correlation cơ bản.
- `identity-service`: ứng dụng Spring Boot MVC, cung cấp health check và cấu trúc package nền tảng.
- Maven parent POM và Maven Wrapper.
- PostgreSQL development environment.
- Flyway migration foundation.
- Testing foundation.
- GitHub Actions workflow cho backend.

**Out of Scope**

- Đăng ký, đăng nhập, đăng xuất và quản lý người dùng.
- JWT authentication và authorization thực tế.
- Provider, Booking, Taxi, Journey và các nghiệp vụ vận tải.
- Redis, RabbitMQ, WebSocket.
- Service discovery và centralized configuration.
- Distributed tracing và monitoring stack.
- Dockerfile cho từng application và triển khai production.
- Kubernetes.

---

## 2. Technology Stack

### 2.1. Initial Foundation

| Nhóm | Công nghệ | Vai trò |
|---|---|---|
| Language | Java 21 | Ngôn ngữ lập trình |
| Framework | Spring Boot 4.2 | Backend application framework |
| Build | Maven + Maven Wrapper | Build và dependency management |
| API Gateway | Spring Cloud Gateway Server WebFlux | Định tuyến request |
| Web | Spring Web MVC | REST API cho business service |
| Monitoring | Spring Boot Actuator | Health check |
| Validation | Jakarta Validation | Kiểm tra dữ liệu đầu vào |
| Persistence | Spring Data JPA | ORM và repository |
| Database | PostgreSQL | Relational database |
| Migration | Flyway | Quản lý schema version |
| Testing | JUnit 5 | Unit testing |
| Testing | Spring Boot Test | Application integration testing |
| Testing | Testcontainers | Integration testing với PostgreSQL |
| Container | Docker Compose | Local database environment |
| CI | GitHub Actions | Build và test tự động |

Các phiên bản dependency phải được quản lý tập trung tại parent POM. Không khai báo version tùy tiện ở từng service.

### 2.2. Future Integration

Các công nghệ sau không thuộc Backend Base. Chúng chỉ được bổ sung khi có use case cụ thể.

| Công nghệ | Thời điểm dự kiến |
|---|---|
| Spring Security + JWT | Sprint 1 – Identity và authentication |
| springdoc OpenAPI | Sprint 1 – Khi có REST endpoint nghiệp vụ |
| ArchUnit | Khi cấu trúc feature và dependency đủ phức tạp |
| Redis | Khi PostgreSQL locking không đáp ứng yêu cầu concurrency hoặc cần TTL-based coordination |
| RabbitMQ | Sprint 4 – Notification và asynchronous events |
| WebSocket/STOMP | Taxi tracking và hỗ trợ trực tuyến |
| PostGIS | Taxi và journey planning |
| Resilience4j | Khi có nhu cầu kiểm soát lỗi giữa các service |
| Micrometer Tracing / Zipkin | Khi cần distributed tracing |
| Prometheus / Grafana | Khi cần monitoring tập trung |
| Dockerfile cho application | Phase triển khai |
| Config Server / Eureka | Chỉ cân nhắc khi có nhu cầu thực tế |

Không cài đặt trước các dependency này chỉ để dự phòng.

---

## 3. Repository Architecture

### 3.1. Monorepo

Frontend và backend được quản lý trong cùng một Git repository.

Cấu trúc cấp cao:

```text
Transportation-Platform/
├── base-frontend/
│   ├── src/
│   ├── public/
│   ├── package.json
│   └── ...
│
├── base-backend/
│   ├── pom.xml
│   ├── mvnw
│   ├── mvnw.cmd
│   ├── .mvn/
│   ├── api-gateway/
│   ├── services/
│   │   └── identity-service/
│   ├── docker-compose.yml
│   └── README.md
│
├── docs/
│
├── .github/
│   └── workflows/
│       ├── frontend.yml
│       └── backend.yml
│
└── README.md
```

Tên thư mục frontend được đổi từ `base/` thành `base-frontend/`. Backend mới được đặt trong `base-backend/`.

Cả hai cùng tồn tại trên branch `base`.

### 3.2. Repository Principles

- Frontend và backend có quy trình build độc lập.
- Mỗi backend application có cấu hình và dependency riêng.
- Maven parent quản lý build và dependency version tập trung.
- Không tạo shared business module giữa các service trong Base.
- Không chia sẻ database schema giữa các service.
- Các application có thể được build và triển khai độc lập về sau.

---

## 4. Maven Architecture

### 4.1. Parent Maven Project

`base-backend/pom.xml` là parent POM và Maven aggregator.

Trách nhiệm:

- Quản lý Java version.
- Quản lý dependency versions.
- Quản lý plugin versions.
- Khai báo các application/module tham gia Maven reactor.
- Chuẩn hóa cấu hình compiler và test.
- Cung cấp build command thống nhất.

Parent POM không chứa business logic hoặc source code dùng chung.

### 4.2. Module Organization

```text
base-backend/
├── pom.xml
│
├── api-gateway/
│   └── pom.xml
│
└── services/
    └── identity-service/
        └── pom.xml
```

Các application được quản lý bởi parent POM nhưng vẫn có dependency và cấu hình riêng.

Không tạo module `common`, `shared` hoặc `core` ở cấp backend trong giai đoạn này.

### 4.3. Maven Wrapper

Sử dụng Maven Wrapper để thống nhất phiên bản Maven giữa môi trường phát triển và CI.

Các lệnh chuẩn:

```bash
./mvnw clean
./mvnw test
./mvnw verify
./mvnw clean verify
```

Trên Windows:

```powershell
.\mvnw.cmd clean verify
```

CI phải sử dụng Maven Wrapper thay vì phụ thuộc vào Maven được cài sẵn trên runner.

---

## 5. Spring Boot Application Architecture

### 5.1. Applications

Backend Base có hai application.

| Application | Framework | Trách nhiệm |
|---|---|---|
| `api-gateway` | Spring Cloud Gateway Server WebFlux | API routing và request correlation |
| `identity-service` | Spring Boot + Spring Web MVC | Health check và service foundation |

Hai application là hai tiến trình độc lập.

Không đặt Spring Web MVC và Spring Cloud Gateway WebFlux vào cùng một application chỉ để giảm số lượng project.

### 5.2. API Gateway

API Gateway là entry point tập trung cho các request từ frontend.

Trách nhiệm ở giai đoạn Base:

- Nhận HTTP request.
- Định tuyến đến service đích theo cấu hình.
- Xử lý và truyền tiếp `X-Request-Id`.
- Chuẩn hóa một số lỗi ở cấp gateway.
- Cung cấp health endpoint.

Ví dụ định tuyến dự kiến:

| Route | Destination |
|---|---|
| `/api/auth/**` | Identity Service |
| `/api/users/**` | Identity Service |
| `/api/health/identity` | Identity Service `/actuator/health` (rewrite tại gateway) |

Route đặt theo resource, không theo tên service: frontend không cần biết resource thuộc service nào, nên việc tách hoặc gộp service về sau không làm đổi URL. Mỗi resource mới phải được khai báo route tại gateway.

Health của service được truy cập qua gateway bằng cách rewrite tới Actuator; không tạo endpoint giả trong service. Chỉ endpoint `health` của Actuator được expose.

Đây là quy ước route dự kiến. API versioning chưa được triển khai trong Base.

Gateway không thực hiện business logic của các service.

Gateway cũng không thay thế authorization tại từng service. Khi triển khai authentication, mỗi service vẫn phải kiểm tra quyền truy cập và quyền sở hữu tài nguyên theo nghiệp vụ.

### 5.3. Identity Service

Identity Service là application mẫu cho các business service về sau.

Phạm vi trong Base:

- Khởi tạo Spring Boot application.
- Cấu hình Spring Web MVC.
- Cấu hình Actuator.
- Cấu hình validation.
- Cấu hình exception handling.
- Cấu hình logging và request correlation.
- Cấu hình PostgreSQL và Flyway.
- Thiết lập testing foundation.

Không triển khai đăng ký, đăng nhập, JWT hoặc quản lý tài khoản trong giai đoạn này.

### 5.4. Package Structure

Sử dụng Feature-based Package Organization.

Cấu trúc định hướng:

```text
identity-service/
└── src/
    ├── main/
    │   ├── java/com/transportation/identity/
    │   │   ├── IdentityServiceApplication.java
    │   │   │
    │   │   ├── user/
    │   │   │   ├── api/
    │   │   │   ├── domain/
    │   │   │   └── infra/
    │   │   │
    │   │   └── common/
    │   │
    │   └── resources/
    │       ├── application.yml
    │       └── db/migration/
    │
    └── test/
        └── java/com/transportation/identity/
```

Ý nghĩa:

- `api`: REST controllers, request/response DTO và API-level concerns.
- `domain`: domain model và business rules.
- `infra`: persistence, external integration và implementation details.
- `common`: các thành phần nội bộ thực sự được dùng chung trong service.

`common` không được trở thành nơi chứa mọi class không biết đặt ở đâu.

DTO sử dụng Java records khi phù hợp.

Không sử dụng Lombok hoặc MapStruct trong Base.

---

## 6. Database Architecture

### 6.1. PostgreSQL

Sử dụng một PostgreSQL container cho local development.

Mỗi microservice có database và database user riêng.

Ví dụ:

```text
PostgreSQL Container
│
├── identity_db
│   └── identity_user
│
├── provider_db
│   └── provider_user
│
└── booking_db
    └── booking_user
```

Trong Backend Base chỉ cần tạo database và user phục vụ Identity Service. Các database khác được bổ sung khi service tương ứng được triển khai.

### 6.2. Database Ownership

Mỗi service sở hữu dữ liệu của mình.

Quy tắc:

- Service chỉ truy cập database thuộc quyền sở hữu.
- Không truy vấn trực tiếp database của service khác.
- Không tạo foreign key xuyên domain.
- Khi tham chiếu dữ liệu thuộc service khác, lưu ID tương ứng.
- Giao tiếp giữa các service thông qua API hoặc event khi được triển khai.

Việc sử dụng chung PostgreSQL container chỉ là lựa chọn hạ tầng local development. Không bắt buộc production phải sử dụng cùng một topology.

### 6.3. Database Migration

Sử dụng Flyway với SQL migration.

Mỗi service quản lý migration riêng:

```text
identity-service/
└── src/main/resources/
    └── db/migration/
        ├── V1__initial_schema.sql
        └── ...
```

Quy tắc:

- Migration được version control.
- Không chỉnh sửa migration đã áp dụng trong môi trường dùng chung.
- Mọi thay đổi schema phải thông qua migration mới.
- Không sử dụng Hibernate tự động tạo hoặc cập nhật schema.

Cấu hình JPA:

```yaml
spring:
  jpa:
    hibernate:
      ddl-auto: validate
```

Flyway là nguồn quản lý schema chính thức. Hibernate chỉ kiểm tra mapping có phù hợp với schema hiện tại hay không.

### 6.4. Database Credentials

Credentials được cung cấp thông qua environment variables.

Không commit username/password production hoặc thông tin xác thực thật vào repository.

---

## 7. API Design Standards

### 7.1. Resource-oriented API

REST API sử dụng resource-based paths.

Ví dụ:

```text
/api/users
/api/users/{userId}
```

Quy ước:

- Sử dụng danh từ cho resource.
- HTTP method thể hiện hành động.
- Không đưa business logic vào URL.
- Chưa triển khai API versioning trong Base.
- Khi có nhu cầu versioning, cần thống nhất chiến lược trước khi mở rộng public API.

### 7.2. JSON Convention

- Request/response sử dụng JSON.
- Property sử dụng camelCase.
- DTO sử dụng Java records khi phù hợp.
- Không expose trực tiếp JPA entity ra API.

### 7.3. Identifier

ID sử dụng UUID.

ID được biểu diễn dưới dạng JSON string.

Không dùng database-generated integer ID làm public identifier.

### 7.4. Date and Time

Thời gian trao đổi qua API sử dụng ISO-8601 và UTC.

Ví dụ:

```json
{
  "createdAt": "2026-12-16T04:00:00Z"
}
```

Các thời điểm tuyệt đối sử dụng kiểu dữ liệu phù hợp như `Instant`.

Không lưu hoặc trao đổi thời gian dưới dạng chuỗi không có timezone khi ý nghĩa của dữ liệu phụ thuộc vào thời điểm tuyệt đối.

### 7.5. Money

Đơn vị tiền tệ mặc định là VND.

Số tiền được biểu diễn bằng số nguyên trong JSON.

Ví dụ:

```json
{
  "amount": 150000,
  "currency": "VND"
}
```

Không sử dụng `float` hoặc `double` để biểu diễn tiền.

### 7.6. Pagination

Không trả trực tiếp Spring Data `Page` ra API.

Sử dụng một response contract cố định.

Ví dụ:

```json
{
  "content": [],
  "page": 0,
  "size": 20,
  "totalElements": 0,
  "totalPages": 0,
  "first": true,
  "last": true
}
```

Quy ước:

- Page index bắt đầu từ 0.
- `size` là số phần tử tối đa trong một trang.
- `totalElements` là tổng số bản ghi.
- `totalPages` là tổng số trang.

Contract này có thể được điều chỉnh khi API thực tế yêu cầu cursor pagination.

Trong Base, pagination chỉ được ghi thành quy ước trong README; DTO/class tương ứng được tạo cùng endpoint danh sách đầu tiên.

---

## 8. Error Handling

### 8.1. Standard Error Format

Sử dụng RFC 9457 Problem Details làm nền tảng cho API error response.

Bổ sung các field:

- `code`: mã lỗi ổn định do ứng dụng định nghĩa.
- `errors`: danh sách lỗi chi tiết, chủ yếu phục vụ validation.
- `requestId`: mã truy vết request.

Ví dụ:

```json
{
  "type": "about:blank",
  "title": "Validation Failed",
  "status": 422,
  "detail": "One or more fields are invalid.",
  "instance": "/api/users",
  "code": "VALIDATION_ERROR",
  "errors": [
    {
      "field": "email",
      "message": "Email format is invalid."
    }
  ],
  "requestId": "f19e1f0e-..."
}
```

### 8.2. HTTP Status Convention

| Status | Ý nghĩa |
|---|---|
| 400 | Request không hợp lệ về cú pháp hoặc cấu trúc |
| 401 | Chưa xác thực hoặc credentials không hợp lệ |
| 403 | Đã xác thực nhưng không có quyền |
| 404 | Không tìm thấy resource |
| 409 | Xung đột trạng thái hoặc dữ liệu |
| 422 | Dữ liệu hợp lệ về cú pháp nhưng không vượt qua validation |
| 429 | Quá giới hạn request |
| 500 | Lỗi nội bộ |
| 502 / 503 / 504 | Lỗi gateway hoặc service phụ thuộc không khả dụng |

Các lỗi phải được ánh xạ nhất quán. Không trả toàn bộ lỗi nghiệp vụ dưới dạng 400 hoặc 500.

### 8.3. Exception Handling

Mỗi service có cơ chế xử lý exception tập trung.

Không trả stack trace, SQL statement hoặc thông tin nội bộ nhạy cảm cho client.

Log nội bộ phải giữ đủ thông tin để điều tra lỗi, nhưng không ghi credentials, access token hoặc dữ liệu nhạy cảm.

Gateway cũng phải chuẩn hóa lỗi phát sinh tại chính gateway, chẳng hạn route không tồn tại hoặc upstream service không khả dụng.

---

## 9. Configuration Management

### 9.1. Configuration Files

Mỗi application sử dụng `application.yml`.

Cấu hình theo profile:

- `local`: local development.
- `test`: automated testing.

Production configuration được cung cấp thông qua environment variables và môi trường triển khai; không phụ thuộc vào secret được lưu trong repository.

### 9.2. Environment Variables

Nguyên tắc:

- Không hardcode secret.
- Không commit file chứa credentials thật.
- Có thể cung cấp `.env.example` với placeholder.
- Các biến môi trường phải được mô tả trong README.
- Không dùng Config Server trong Base.

Các thông tin như database URL, username và password được inject vào application thông qua environment variables.

### 9.3. Profile Responsibilities

| Profile | Mục đích |
|---|---|
| `local` | Kết nối PostgreSQL trong môi trường phát triển |
| `test` | Cấu hình phục vụ automated tests |
| Production | Sử dụng cấu hình từ environment/deployment platform |

Không đưa secret vào Git để tiện chạy local.

---

## 10. Logging and Request Correlation

### 10.1. Logging

Sử dụng Logback mặc định của Spring Boot.

Log cần có:

- Timestamp.
- Log level.
- Application/service name.
- Request ID khi có request context.
- Message.
- Exception stack trace đối với lỗi cần điều tra.

Không xây dựng logging framework riêng trong Base.

### 10.2. Request ID

Sử dụng HTTP header:

```text
X-Request-Id
```

Quy trình:

1. Request đến Gateway.
2. Gateway kiểm tra header.
3. Nếu không có hoặc không hợp lệ, Gateway tạo UUID mới.
4. Gateway đưa ID vào request context (exchange attribute và Reactor Context) và ghi vào access log của request.
5. Gateway truyền ID đến downstream service.
6. Service tiếp nhận ID và đưa vào MDC.
7. Log của các application có thể đối chiếu bằng cùng request ID.

Trong Base, gateway (WebFlux) chỉ cam kết request ID xuất hiện trong access log. Lan truyền MDC cho mọi dòng log của gateway cần thư viện context propagation và thuộc Future Integration.

Mỗi service phải có cơ chế làm sạch MDC sau khi request kết thúc để tránh rò rỉ context giữa các request.

Đối với các request gọi trực tiếp service trong local development hoặc integration test, service phải có khả năng tạo request ID nếu header chưa tồn tại.

---

## 11. Validation

Sử dụng Jakarta Bean Validation.

Validation được thực hiện ở API boundary để kiểm tra dữ liệu đầu vào.

Ví dụ:

- `@NotNull`
- `@NotBlank`
- `@Email`
- `@Size`
- `@Min`
- `@Max`

Validation errors được chuyển thành HTTP 422 theo API error contract.

Cần phân biệt:

- Structural validation: dữ liệu không đúng định dạng hoặc thiếu trường bắt buộc.
- Business validation: dữ liệu đúng cấu trúc nhưng vi phạm quy tắc nghiệp vụ.

Không sử dụng Bean Validation để thay thế business rules trong domain layer.

---

## 12. Testing Strategy

### 12.1. Testing Stack

| Công cụ | Vai trò |
|---|---|
| JUnit 5 | Test framework |
| Spring Boot Test | Spring application testing |
| Mockito | Mock dependencies |
| Testcontainers | PostgreSQL integration testing |

### 12.2. Test Levels

**Unit Test**

Kiểm tra logic độc lập, không khởi động Spring Context nếu không cần thiết.

**Application Test**

Kiểm tra Spring configuration, controller, validation, exception handling và application behavior.

**Database Integration Test**

Sử dụng Testcontainers PostgreSQL để kiểm tra:

- Database connectivity.
- Flyway migrations.
- JPA mapping.
- Repository queries.
- Transaction behavior cơ bản.

Không phụ thuộc vào một PostgreSQL instance đang chạy trên máy developer để thực hiện integration tests.

### 12.3. Testing Principles

- Test phải chạy được trong CI.
- Test không phụ thuộc thứ tự thực thi.
- Không dùng mock thay thế cho mọi integration test.
- Database integration test sử dụng PostgreSQL thực tế thông qua Testcontainers.
- Không yêu cầu test production credentials.

---

## 13. Docker and Local Development

### 13.1. Docker Compose

Docker Compose trong Backend Base chỉ chịu trách nhiệm chạy PostgreSQL.

Ví dụ cấu trúc:

```text
base-backend/
├── docker-compose.yml
└── ...
```

Không bắt buộc chạy Gateway và Identity Service bằng Docker trong giai đoạn Base.

### 13.2. Local Development Flow

Quy trình phát triển dự kiến:

1. Khởi động PostgreSQL bằng Docker Compose.
2. Chạy Identity Service trực tiếp bằng Maven hoặc IDE.
3. Chạy API Gateway trực tiếp bằng Maven hoặc IDE.
4. Gửi request qua Gateway để kiểm tra routing.
5. Chạy automated tests bằng Maven Wrapper.

### 13.3. Environment Separation

Docker Compose chỉ phục vụ local development.

Production deployment, application containers và orchestration thuộc các Phase sau.

---

## 14. CI Foundation

### 14.1. GitHub Actions Workflows

Sử dụng hai workflow riêng:

```text
.github/
└── workflows/
    ├── frontend.yml
    └── backend.yml
```

`frontend.yml` chịu trách nhiệm kiểm tra frontend.

`backend.yml` chịu trách nhiệm kiểm tra backend.

### 14.2. Backend CI Responsibilities

Backend workflow thực hiện:

1. Checkout repository.
2. Thiết lập Java 21.
3. Thiết lập Maven cache nếu phù hợp.
4. Chạy Maven Wrapper.
5. Chạy clean verify.
6. Trả trạng thái thành công/thất bại cho GitHub.

Testcontainers cần có môi trường Docker khả dụng trên runner.

### 14.3. Path Filtering

Backend workflow cần kích hoạt khi có thay đổi liên quan đến:

- `base-backend/**`
- `.github/workflows/backend.yml`
- Các file build hoặc configuration dùng chung nếu có.

Frontend workflow cần lọc theo `base-frontend/**` và workflow tương ứng.

Không chỉ kiểm tra hai thư mục chính mà bỏ qua các file ảnh hưởng đến quá trình build.

---

## 15. Security Boundaries

Security được thiết kế theo nguyên tắc Defense in Depth.

Trong Backend Base:

- Chưa triển khai authentication.
- Chưa triển khai JWT.
- Chưa triển khai authorization nghiệp vụ.
- Không lưu secret trong repository.
- Không expose stack trace và thông tin nhạy cảm.
- Gateway không được coi là ranh giới bảo mật duy nhất.

Khi triển khai Sprint 1:

- Identity Service chịu trách nhiệm authentication.
- Spring Security được tích hợp vào các service cần bảo vệ.
- JWT được xác thực theo một quy ước thống nhất.
- Mỗi service chịu trách nhiệm authorization đối với dữ liệu và nghiệp vụ của mình.
- Không tin tưởng user identity hoặc role do client tự gửi.

---

## 16. Architectural Principles

Các nguyên tắc cần duy trì trong quá trình phát triển:

### 16.1. Database per Service

Mỗi service sở hữu database riêng. Không truy cập trực tiếp database của service khác.

### 16.2. Independent Deployment

Mỗi service là một application có thể build và triển khai độc lập.

### 16.3. No Premature Infrastructure

Chỉ bổ sung Redis, RabbitMQ, service discovery, tracing hoặc monitoring khi có nhu cầu thực tế.

### 16.4. Explicit Dependencies

Dependency phải được khai báo rõ ràng. Không tạo shared module chỉ để giảm số lượng dòng code.

### 16.5. API Contract First

API contract phải ổn định và được mô tả rõ trước khi frontend tích hợp sâu với backend.

### 16.6. Security at Every Service

Gateway không thay thế kiểm tra quyền truy cập tại service.

### 16.7. Incremental Microservices

Không tạo toàn bộ service dự kiến ngay từ đầu. Chỉ mở rộng theo nhu cầu của Sprint và business capability.

---

## 17. Backend Base Definition of Done

Backend Base được xem là hoàn thành khi đáp ứng các tiêu chí:

### Repository & Maven

- [ ] Có `base-backend/`.
- [ ] Có parent POM.
- [ ] Có Maven Wrapper.
- [ ] Build được bằng Java 21.
- [ ] Dependency và plugin versions được quản lý tập trung.

### Applications

- [ ] Có `api-gateway`.
- [ ] Có `identity-service`.
- [ ] Gateway sử dụng Spring Cloud Gateway WebFlux.
- [ ] Identity Service sử dụng Spring Web MVC.
- [ ] Hai application chạy độc lập.
- [ ] Gateway có thể định tuyến đến Identity Service.
- [ ] Có health endpoint.

### API & Error Handling

- [ ] Có API conventions.
- [ ] Có chuẩn Problem Details.
- [ ] Có custom error code.
- [ ] Có validation error format.
- [ ] Có request ID.
- [ ] Có HTTP status mapping thống nhất.

### Database

- [ ] Có PostgreSQL Docker Compose.
- [ ] Có database và user riêng cho Identity Service.
- [ ] Có Flyway.
- [ ] Có migration mẫu.
- [ ] Hibernate sử dụng `ddl-auto: validate`.

### Quality & Testing

- [ ] Có logging chuẩn.
- [ ] Có MDC request correlation.
- [ ] Có Jakarta Validation.
- [ ] Có JUnit 5.
- [ ] Có Spring Boot Test.
- [ ] Có Testcontainers PostgreSQL.
- [ ] Unit test và integration test chạy thành công.

### CI & Documentation

- [ ] Có `backend.yml`.
- [ ] Có path filtering hợp lý.
- [ ] CI chạy thành công.
- [ ] Có README hướng dẫn local development.
- [ ] Có tài liệu environment variables.
- [ ] Có hướng dẫn chạy migration và testing.

---

## 18. Future Development Direction

Sau khi Backend Base hoàn thành, các bước phát triển tiếp theo dự kiến:

| Giai đoạn | Định hướng |
|---|---|
| Sprint 1 | Identity, authentication, authorization foundation |
| Sprint tiếp theo | Các service quản lý provider và dữ liệu vận tải |
| Mobility Integration | Journey, booking và taxi |
| AI Integration | Recommendation, optimization và Travel Assistant |
| Deployment Phase | Application Dockerfiles, production configuration và deployment |

Danh sách service cụ thể, business boundaries và thứ tự triển khai phải được xác nhận trong tài liệu Business Analysis và System Design tương ứng.

---

## 19. Design Decisions Summary

| # | Chủ đề | Quyết định |
|---|---|---|
| 1 | Repository | Monorepo: `base-frontend/` và `base-backend/` |
| 2 | Maven | Một parent POM quản lý version và build |
| 3 | Package | Feature-based: `api/`, `domain/`, `infra/`, `common/` |
| 4 | Applications | `api-gateway` và `identity-service` |
| 5 | Gateway | Spring Cloud Gateway Server WebFlux |
| 6 | Business Service | Spring Web MVC |
| 7 | Database | PostgreSQL, database và user riêng cho từng service |
| 8 | Migration | Flyway SQL |
| 9 | ORM | Spring Data JPA, Hibernate `ddl-auto: validate` |
| 10 | API | REST, JSON camelCase, UUID, ISO-8601 UTC |
| 11 | Money | Số nguyên VND |
| 12 | Error | RFC 9457 Problem Details mở rộng |
| 13 | Configuration | `application.yml`, `local` và `test`, secret qua environment variables |
| 14 | Logging | Logback và MDC với `X-Request-Id` |
| 15 | Validation | Jakarta Validation, HTTP 422 cho validation errors |
| 16 | Testing | JUnit 5, Spring Boot Test, Testcontainers |
| 17 | Docker | Compose chỉ chạy PostgreSQL |
| 18 | CI | Workflow riêng cho frontend và backend |

## 20. Change Log

| Version | Thay đổi |
|---|---|
| 1.0 | Bản đầu tiên |
| 1.1 | Route theo resource (`/api/auth/**`, `/api/users/**`) thay cho `/api/identity/**`; health qua gateway bằng rewrite tới Actuator, không tạo endpoint giả; request ID tại gateway chỉ cam kết trong access log (không thêm context propagation); pagination chỉ là quy ước, chưa tạo DTO khi chưa có endpoint danh sách; làm sạch định dạng Markdown |

**End of Backend Base Design v1.1**
