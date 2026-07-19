# HiJDK Cloud Drive — 个人云盘系统

> **HiJDK Cloud Drive** · 基于 Spring Boot 的轻量级个人云存储系统

一个全功能的个人云盘系统，支持文件上传下载、文件夹管理、MD5 秒传去重、文件分享与转存、回收站与彻底删除、用户空间统计等完整功能链路。

---

## 功能特性

| 模块 | 功能 |
|------|------|
| **用户系统** | 注册、登录、Kaptcha 图形验证码、拦截器认证鉴权 |
| **文件管理** | 文件/文件夹上传、下载、重命名、移动、复制、排序（名称/时间/大小） |
| **秒传去重** | MD5 哈希校验，相同文件秒传不重复占用磁盘 |
| **回收站** | 逻辑删除 → 回收站 → 还原 / 彻底删除 |
| **文件分享** | 生成提取码 + 分享链接，支持隐私模式访问与转存 |
| **空间统计** | 用户已用/总空间实时计算（默认 10GB/人） |
| **危险格式拦截** | 上传时自动拦截 `.exe/.bat/.sh` 等危险文件格式 |

---

## 技术栈

| 层级 | 技术 |
|------|------|
| **后端框架** | Spring Boot 2.7.6 |
| **ORM** | MyBatis-Plus |
| **数据库** | Microsoft SQL Server |
| **前端模板** | Thymeleaf |
| **前端样式** | Bootstrap 5 + jQuery |
| **构建工具** | Maven |
| **开发工具** | IntelliJ IDEA |

---

## 项目结构

```
clouddisk/
├── src/main/java/com/buaa/clouddisk/
│   ├── ClouddiskApplication.java          # Spring Boot 入口
│   ├── common/
│   │   ├── exception/                     # 全局异常处理
│   │   ├── result/                        # 统一响应格式
│   │   └── util/                          # 工具类（MD5、文件格式校验）
│   ├── config/                            # Kaptcha、MyBatis、Web MVC 配置
│   ├── interceptor/                       # 登录拦截器
│   └── module/
│       ├── file/                          # 文件模块（CRUD、上传、下载）
│       ├── share/                         # 分享模块（创建、提取、转存）
│       ├── storage/                       # 物理存储引擎
│       └── user/                          # 用户模块（注册、登录）
├── src/main/resources/
│   ├── application.yml                    # 数据库 & 存储配置
│   ├── templates/                         # Thymeleaf 页面模板
│   │   ├── login.html                     # 登录页
│   │   ├── register.html                  # 注册页
│   │   ├── index.html                     # 文件管理主页
│   │   ├── share.html                     # 分享提取页
│   │   └── profile.html                   # 个人中心
│   └── static/                            # Bootstrap、jQuery、图片
└── pom.xml                                # Maven 依赖
```

---

## 快速开始

### 环境要求

- **JDK 11**
- **Maven 3.6+**
- **Microsoft SQL Server**（2012 及以上）
- **现代浏览器**（Chrome / Edge / Firefox）

### 1. 初始化数据库

打开 SSMS，执行：

```sql
CREATE DATABASE CloudDiskDB;
GO
```

建表语句（用户表、文件表、分享表）：

```sql
-- 用户表
CREATE TABLE sys_user (
    user_id BIGINT IDENTITY(1,1) PRIMARY KEY,
    username VARCHAR(50) NOT NULL UNIQUE,
    password VARCHAR(100) NOT NULL,
    nickname NVARCHAR(50),
    total_size BIGINT DEFAULT 1073741824,
    used_size BIGINT DEFAULT 0,
    create_time DATETIME DEFAULT GETDATE()
);

-- 文件表
CREATE TABLE sys_file (
    file_id BIGINT IDENTITY(1,1) PRIMARY KEY,
    user_id BIGINT NOT NULL,
    parent_id BIGINT NOT NULL DEFAULT 0,
    filename NVARCHAR(255) NOT NULL,
    is_folder BIT NOT NULL DEFAULT 0,
    file_size BIGINT DEFAULT 0,
    file_type VARCHAR(20),
    file_path VARCHAR(500),
    identifier VARCHAR(32),
    is_deleted BIT DEFAULT 0,
    update_time DATETIME DEFAULT GETDATE(),
    create_time DATETIME DEFAULT GETDATE()
);

-- 分享表
CREATE TABLE sys_share (
    share_id BIGINT IDENTITY(1,1) PRIMARY KEY,
    file_id BIGINT NOT NULL,
    user_id BIGINT NOT NULL,
    code VARCHAR(10) NOT NULL,
    status BIT DEFAULT 0,
    expire_time DATETIME,
    create_time DATETIME DEFAULT GETDATE(),
    visit_count INT DEFAULT 0
);
```

### 2. 修改配置

编辑 `src/main/resources/application.yml`：

```yaml
spring:
  datasource:
    url: jdbc:sqlserver://localhost:1433;databaseName=CloudDiskDB;encrypt=false;trustServerCertificate=true
    username: sa
    password: 你的数据库密码

clouddisk:
  upload-path: D:\clouddisk\clouddisk_storage
```

### 3. 启动项目

```bash
# Maven 打包
mvn clean package -DskipTests

# 运行
java -jar target/clouddisk-0.0.1-SNAPSHOT.jar
```

浏览器访问 **http://localhost:8080**。

---

## 测试流程

1. 注册新账号 → 登录系统（输入图形验证码）
2. 上传文件 → 下载文件 → 重命名 → 移动 → 复制
3. 分享文件 → 获取提取码 → 隐私模式访问分享链接 → 提取/转存
4. 删除文件 → 进入回收站 → 还原 / 彻底删除
5. 上传相同文件 → 验证秒传去重（磁盘不重复占用）

---

## 课程信息

本项目为北京航空航天大学《Java 程序设计》课程大作业。

**开发者**：杨浩田、敬兴、董蠡、王凯乐
