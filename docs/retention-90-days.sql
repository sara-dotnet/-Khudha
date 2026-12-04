-- Khudha retention policy: remove sessions, submissions, reviews, messages, and task data
-- after 90 days. Review the cutoff and take a database backup before scheduling this job.
-- Run against KhudhaPrototype only. Safe to run repeatedly.
SET NOCOUNT ON;
SET XACT_ABORT ON;
IF DB_NAME() <> N'KhudhaPrototype'
    THROW 50001, 'Run this script against KhudhaPrototype only.', 1;

DECLARE @Cutoff datetime2(0) = DATEADD(day, -90, SYSUTCDATETIME());
BEGIN TRANSACTION;
CREATE TABLE #ExpiredSessions (Id uniqueidentifier PRIMARY KEY);
INSERT #ExpiredSessions(Id)
SELECT Id FROM dbo.Sessions WHERE CreatedAtUtc < @Cutoff;

DELETE m FROM dbo.Messages AS m INNER JOIN #ExpiredSessions AS s ON s.Id=m.SessionId;
DELETE a FROM dbo.Attempts AS a INNER JOIN dbo.Tasks AS t ON t.Id=a.TaskId
    INNER JOIN #ExpiredSessions AS s ON s.Id=t.SessionId;
DELETE t FROM dbo.Tasks AS t INNER JOIN #ExpiredSessions AS s ON s.Id=t.SessionId;
DELETE s FROM dbo.Sessions AS s INNER JOIN #ExpiredSessions AS e ON e.Id=s.Id;
COMMIT TRANSACTION;
