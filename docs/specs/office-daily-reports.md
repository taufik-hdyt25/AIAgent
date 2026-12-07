# Office daily reports

## Goal
Show TH Blog and Shopee AI Caption publishing results in Office for the current Jakarta day.

## Non-goals
Do not delete content or publishing history in either source application. Reporting must not determine whether a publish succeeds.

## Acceptance criteria
- Reports use the authenticated Office reporting endpoint and only the current `Asia/Jakarta` day appears in Office.
- At 00:00 WIB, the Office storage removes previous-day activity and its event copies, including when the service starts after midnight.
- TH Blog and Shopee AI Caption use their existing production reporters. The Office receiver does not retain arbitrary report metadata.

## Verification
- TH Agent: `node --test test/project-report-service.test.js` and `npm test`.
- VPS: verify that the existing TH Blog and Shopee AI Caption reporters can reach the receiver using their configured credential, without triggering a publish.
- Live: verify receiver authentication and read the current Office activity from the authenticated endpoint.
