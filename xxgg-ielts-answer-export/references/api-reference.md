# 接口参考

来源：对 `resources\app.asar`（`xxgg-ielts` v0.9.19-rc.4）的静态逆向，并经本机登录态只读实测。

## 基座

| 环境 | practiceApiBaseUrl / userAuthApiBaseUrl |
|---|---|
| online（默认） | `https://www.9fnnn.com/api` |
| test | `https://xxgg-test.jingying.vip/api` |
| local | `http://localhost:28080/api` |
| 长连接 | `https://www.9fnnn.com/api/listen` |

环境变量覆盖：`XXGG_API_MODE`、`XXGG_API_BASE_URL`、`XXGG_PRACTICE_API_BASE_URL`、`XXGG_USER_AUTH_API_BASE_URL`。

## 鉴权

```
token: <JWT>
Content-Type: application/json
```

- 裸 `token` 头，**不是** `Authorization: Bearer`。
- Token 存放于渲染进程 `localStorage.token`，对应 `%APPDATA%\<userData>\Local Storage\leveldb\*.log`。
- 请求头还会带 `X-XXGG-Client-Id`（仅邮箱验证码接口需要）。
- 会话续期：`POST /user-auth/v1/session/renew`。

## 响应信封

```jsonc
// 成功
{ "code": 200, "data": { ... }, "msg": "..." }

// 业务失败（HTTP 仍为 200）
{ "code": "401", "data": null, "msg": "Practice attempt not found" }

// 网关失败
{ "code": 401, "message": "凭证过期，请重新登录！", "result": null, "success": true }
```

`code` 可能是数字 `200` 或字符串 `"200"`，判断时两者都要接受。注意部分接口成功时数据在 `data`，而网关错误用 `result`/`message`，字段名不统一。

## 核心接口

### 听力 / 阅读

| 方法 | 路径 | 说明 |
|---|---|---|
| POST | `/practice/v1/attempts` | 提交整份作答 |
| GET | `/practice/v1/results/{attemptId}` | 答卷详情 |
| GET | `/practice/v1/results/{attemptId}/review` | 逐题评阅（含正确答案与解析） |
| GET | `/practice/v1/question-analysis?questionId&partId&groupId` | 单题解析 |
| POST | `/practice/v1/mixed-practice/compositions/{id}/attempts` | 混合练习提交 |
| GET | `/practice/v1/mixed-practice/compositions/{id}/review` | 混合练习评阅 |
| GET | `/practice/v1/mixed-practice/compositions/history` | 混合练习历史 |

提交载荷（`buildSubmitData` 还原）：

```json
{
  "unitId": "单元ID",
  "channel": "reading | listening",
  "timer": { "…计时快照…": "服务端用于校验用时" },
  "parts": [{
    "id": "partId",
    "groups": [{
      "id": "groupId",
      "type": "multiple-choice | matching | fill | …",
      "questions": [
        { "id": "questionId", "qNumber": "1", "userAnswer": "A", "bookmarked": true }
      ]
    }]
  }]
}
```

评阅响应：

```json
{
  "resultParts": [{
    "id": "partId",
    "groups": [{
      "id": "groupId",
      "type": "fill",
      "questions": [{
        "qNumber": "1", "questionId": "…",
        "userAnswer": "A", "rightAnswer": "B", "isCorrect": false
      }]
    }]
  }],
  "resultDetails": [{
    "qNumber": "1", "partId": "…", "groupId": "…", "questionId": "…",
    "userAnswer": "A", "rightAnswer": "B",
    "state": true, "correct": false, "isCorrect": false
  }],
  "attempt": { "elapsedSeconds": 1234 }
}
```

同义字段并存，客户端用 `??` 兜底：`rightAnswer` ≡ `correctAnswer`，`state` ≡ `correct` ≡ `isCorrect`。

解析对象：`explanation = { content(HTML), imageUrl, options[{choice,content}], analysisList[] }`。

### 写作

| 方法 | 路径 | 说明 |
|---|---|---|
| POST | `/practice/v1/units/writing/attempts/submit` | 提交作文 |
| POST | `/practice/v1/units/writing/attempts/draft` | 保存草稿 |
| GET | `/practice/v1/units/writing/attempts/latest?unitId=` | 最近一次作答 |
| GET | `/practice/v1/units/writing/attempts/{attemptId}/review` | 作文评阅 |

提交体：`{ "unitId", "part", "answerText", "timer" }`
评阅顶层：`{ "unit": { "id"/"unitId" }, "attempt": { "answerText", "elapsedSeconds", "scoringStatus" }, "annotations": [...] }`
`scoringStatus` 为空或 `"unscored"` 表示未评分。

### 单词拼写回忆

| 方法 | 路径 | 说明 |
|---|---|---|
| POST | `/practice/v1/spelling-recall/units/{unitId}/attempts` | 开始一次 |
| POST | `/practice/v1/spelling-recall/attempts/{id}/answers` | 逐词作答（20s 超时） |
| POST | `/practice/v1/spelling-recall/attempts/{id}/finish` | 结束 |
| GET | `/practice/v1/spelling-recall/attempts/{id}` | 作答详情 |
| GET | `/practice/v1/spelling-recall/attempts/{id}/review` | 评阅 |
| GET | `/practice/v1/spelling-recall/wrong-words?offset&limit` | 错词本 |

作答详情字段：

```
attemptId, unitId, partId, status, total, recordedCount, answeredCount,
correctCount, accuracy, nextNumber, resumed, submittedAt
records[]: {
  questionId, answerWord, acceptedAnswers[], state, materialState,
  correct, skipped, near, translationZh, answerGlossZh,
  sentenceAudioUrl, answerAudioUrl, recordedAt
}
```

`near: true` 表示近似正确（拼写接近），`skipped` 表示跳过。

### 历史与统计

| 方法 | 路径 | 关键参数 |
|---|---|---|
| GET | `/practice/v1/me/practice-history/records` | `date`（**必填**，YYYY-MM-DD）、`pageNo`、`pageSize`、`historyMode`（`regular` / `spelling_recall`）、`includeEntryModes=memory_link,spelling_recall` |
| GET | `/practice/v1/me/practice-history/calendar` | `month`（YYYY-MM） |
| GET | `/practice/v1/me/practice-history/calendar-window` | `endMonth`、`monthCount`（实测 12 可用） |
| GET | `/practice/v1/me/practice-stats` | 无 |

records 响应：

```json
{ "date": "2026-11-04", "pageNo": 1, "pageSize": 10, "total": 3,
  "totalPages": 1, "practiceDays": 12, "timezone": "Asia/Shanghai",
  "records": [] }
```

单条记录：

```
recordId, recordType("single_unit" | 其他), channel, completedAt,
titleEn, displayTitle, titleZh, accuracy, averageAccuracy,
availabilityStatus, canOpenReview, canRedo, reviewTarget, redoTarget, unitId
items[]: { partLabel, partNo, partCode, titleEn, titleZh, accuracy,
           averageAccuracy, availabilityStatus, canOpenReview, canRedo,
           reviewTarget, redoTarget, originalUnitId, originalAlbumId,
           compositionPartId }
```

**`reviewTarget` 是多态对象**，决定能否下钻到逐题答案：

```json
{ "type": "single_attempt",          "attemptId": "…" }   // → /results/{attemptId}/review
{ "type": "spelling_recall_attempt", "attemptId": "…" }   // → /spelling-recall/attempts/{id}/review
```

`redoTarget` 同理：`{ "type": "unit_exam" | "spelling_recall_unit", "unitId": "…" }`。

若 `canOpenReview` 为 false 或 `reviewTarget` 为 null，该次作答没有评阅数据，只有汇总正确率。

practice-stats 响应：按 `listening` / `reading` 分域，每域含 `attempted`、`avgTotal`、`total`、`trend.points[]`，并按 `parts[]`（Part 1–4）与 `types[]`（`sc` 单选、`mc` 多选、`match` 匹配、`map` 地图、`fill` 填空及子类）给出 `accuracy` 与 `avg`。

### 笔记 / 高亮 / 标签

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/practice/v1/question-notes?questionIds=a,b,c` | 读题目笔记 |
| PUT | `/practice/v1/question-notes` | 存题目笔记 |
| GET | `/practice/v1/question-notes/catalog-summary?unitIds=` | 笔记汇总 |
| GET | `/practice/v1/highlights?unitId=` | 读正文高亮 |
| POST | `/practice/v1/highlights` | 存正文高亮 |
| GET | `/practice/v1/question-tags?mode=` | 标签目录 |
| POST | `/practice/v1/question-tags` | 建标签 `{mode, displayName}` |
| PUT | `/practice/v1/question-tags/{tagId}` | 改名 |
| PUT | `/practice/v1/question-tags/{tagId}/questions/{questionId}` | 打标签 |
| DELETE | `/practice/v1/question-tags/{tagId}/questions/{questionId}` | 去标签 |
| GET | `/practice/v1/question-tags/selections?questionIds=` | 查标签归属 |

高亮对象含 `type`（`highlight` / `note`）、`partId`、`area` / `range.area`（`text`）等定位字段。

## 其余可读接口

| 分类 | 接口 |
|---|---|
| 单元与专辑 | `/practice/v1/units?channel=`、`/practice/v1/albums`、`/practice/v1/albums/{id}/units`、`/practice/v1/units/{id}/exam`、`/practice/v1/units/{id}/required-parts`、`/practice/v1/unit-status`、`/practice/v1/unit-title-directory` |
| 高频 / 科普 / 词汇 | `/practice/v1/high-frequency/albums`、`/practice/v1/kepu/albums`、`/practice/v1/listening/vocabulary`、`…/entries/{id}`、`…/favorite`、`…/hidden` |
| 资源包 | `/practice/v1/packs/latest`、`/practice/v1/part-keyword-search/manifest`、`…/package` |
| 权限 | `/practice/v1/me/feature-entitlements`、`/practice/v1/me/entitlement-proof-submissions/current` |
| 句子翻译 | `/practice/v1/parts/{partId}/sentence-translations?locale=zh-CN` |
| 客户端 | `/practice/v1/runtime-mode`、`/practice/v1/client-info-banners` |
| 账号 | `/user/v1/user/info`、`/user-auth/v1/session/renew`、`/user/v1/register`、`/user/v1/login[/web]`、`/user-auth/v1/email-code/login` |

## 已知未解字段

- `timer` 快照的字段结构在静态层被压缩器内联，未完全展开；服务端用于校验用时与防作弊。
- `reviewTarget` 除 `type`/`attemptId` 外的其余键未在客户端读取，可能含展示用冗余字段。

上述两项如需补齐，用 `--keep-raw` 跑一次真实数据后直接观察原始 JSON。
