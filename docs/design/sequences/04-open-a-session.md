# Open a session

Before the first stories call

```mermaid
sequenceDiagram
    participant S as Angular SPA<br/>interceptor + Turnstile widget
    participant M as HumanSessionMiddleware<br/>serves /api/v1/session
    participant V as TurnstileVerifier<br/>checks the token
    participant T as Cloudflare Turnstile<br/>challenge and siteverify
    S->>M: 1 GET /api/v1/session
    M->>M: 2 is the cookie valid? read the site key and script URL
    M-->>S: 3 required, siteKey, scriptUrl, active
    alt a session is required and not active
        S->>T: 4 load the script, run the widget (interaction-only)
        T-->>S: 5 challenge token (single use)
        S->>M: 6 POST /api/v1/session {challengeToken}
        M->>V: 7 VerifyAsync(VerifyHumanCriteria)
        V->>T: 8 POST siteverify {secret, token, remote IP}
        T-->>V: 9 success, or error codes
        V-->>M: 10 true or false
        alt the token is valid
            M->>M: 11 create the signed nf_session cookie
            M->>S: 12 204 + Set-Cookie nf_session
        else not human
            M-->>S: 13 403 problem
        end
    end
```
