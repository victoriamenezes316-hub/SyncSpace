interface InvitationEmail {
  email: string;
  invitationUrl: string;
}

export async function sendInvitationEmail(
  apiKey: string,
  invitation: InvitationEmail,
  from = "SyncSpace <onboarding@resend.dev>"
): Promise<void> {
  const url = new URL(invitation.invitationUrl);

  if (!["http:", "https:"].includes(url.protocol)) {
    throw new Error("Invalid invitation URL");
  }

  const safeUrl = url.href
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      from,
      to: [invitation.email],
      subject: "You've been invited to SyncSpace!",
      html: `
        <div style="font-family:Arial;background:#FDF2F8;padding:40px;">
          <div style="max-width:500px;margin:auto;background:white;padding:32px;border-radius:20px;text-align:center;">
            <h1 style="color:#DB2777;">SyncSpace</h1>
            <h2>You've been invited!</h2>
            <p>Join a collaborative workspace and start creating together.</p>
            <a href="${safeUrl}" style="display:inline-block;background:#DB2777;color:white;padding:16px 28px;border-radius:10px;text-decoration:none;">
              Accept Invitation
            </a>
            <p style="color:#64748b;font-size:12px;margin-top:30px;">
              Collaborate. Create. Connect.
            </p>
          </div>
        </div>
      `
    }),
    signal: AbortSignal.timeout(10000)
  });

  if (!response.ok) {
    throw new Error(`Email delivery request failed: ${response.status}`);
  }
}
