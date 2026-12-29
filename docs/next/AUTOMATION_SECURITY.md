# Automation boundaries

| Request | Current behaviour |
|---|---|
| Read a note, preview a plan, calculate spending | Private workspace after authentication |
| Change a task or expense | Review in the UI before Run. The authenticated owner API can submit a permitted local write explicitly. |
| Turn on a sensor | Initiated by a local UI button, subject to browser consent. Stop, hidden tab or expiry ends the capture. No continuous public-page access. |
| Search online | Confirm the exact search text separately. A request already sent cannot be withdrawn. |
| Send a message, make a payment, enter a code or change security settings | Hand off to the official application. Draft generation has no send privilege. |
| Run software, operate a phone, modify a repository or automate unrestricted browsing | Outside the new service. Desktop tests and native experiments are separate. |

Never paste a session token into a question. Stop latches future commands until Resume. Closing the browser does not stop the backend. Use Ctrl+C in its terminal to shut it down. Keep OS safeguards enabled. A full security review and hardware acceptance remain pending.
