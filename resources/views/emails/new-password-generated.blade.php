<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>Your New Account Password — RCAL PIMS</title>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; margin: 0; padding: 24px; color: #1e293b;">
    <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 16px; border: 1px solid #e2e8f0; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);">
        
        <!-- Header -->
        <div style="background-color: #0b1727; padding: 28px 32px; text-align: center; border-bottom: 4px solid #f59e0b;">
            <h1 style="color: #ffffff; font-family: Georgia, serif; font-size: 20px; margin: 0; letter-spacing: 0.5px;">
                ARCHDIOCESE OF LIPA
            </h1>
            <p style="color: #fbbf24; font-size: 11px; text-transform: uppercase; letter-spacing: 1.5px; margin: 6px 0 0 0; font-weight: bold;">
                Parish Information Management System (RCAL PIMS)
            </p>
        </div>

        <!-- Body -->
        <div style="padding: 32px;">
            <div style="text-align: center; margin-bottom: 24px;">
                <span style="background-color: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe; padding: 6px 14px; border-radius: 9999px; font-size: 12px; font-weight: bold; text-transform: uppercase;">
                    Password Recovery
                </span>
                <h2 style="font-size: 22px; color: #0f172a; margin: 16px 0 4px 0;">New Password Generated</h2>
                <p style="color: #64748b; font-size: 13px; margin: 0;">Your account access has been renewed</p>
            </div>

            <p style="font-size: 14px; line-height: 1.6; color: #334155;">
                Dear <strong>{{ $user->display_name_or_username }}</strong>,
            </p>
            <p style="font-size: 14px; line-height: 1.6; color: #334155;">
                A new password has been successfully generated for your canonical account. You can now use the credentials below to log in:
            </p>

            <!-- Credentials Card -->
            <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 20px; margin: 24px 0;">
                <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
                    <tr>
                        <td style="padding: 8px 0; color: #64748b; font-weight: bold;">Username / Handle:</td>
                        <td style="padding: 8px 0; text-align: right; font-family: monospace; font-weight: bold; color: #0f172a;">{{ $user->username }}</td>
                    </tr>
                    <tr>
                        <td style="padding: 8px 0; color: #64748b; font-weight: bold;">Registered Email:</td>
                        <td style="padding: 8px 0; text-align: right; font-weight: bold; color: #0f172a;">{{ $user->email }}</td>
                    </tr>
                    <tr>
                        <td style="padding: 12px 0 8px 0; color: #b45309; font-weight: bold; font-size: 14px;" colspan="2">
                            New Generated Password:
                        </td>
                    </tr>
                    <tr>
                        <td colspan="2" style="padding: 4px 0;">
                            <div style="background-color: #fef3c7; border: 2px dashed #f59e0b; border-radius: 8px; padding: 12px; text-align: center; font-family: 'Courier New', Courier, monospace; font-size: 20px; font-weight: bold; color: #92400e; letter-spacing: 2px;">
                                {{ $newPassword }}
                            </div>
                        </td>
                    </tr>
                </table>
            </div>

            <!-- Sign In Call to Action -->
            <div style="text-align: center; margin: 28px 0;">
                <a href="{{ url('/login') }}" style="background-color: #0b1727; color: #fbbf24; text-decoration: none; padding: 14px 28px; border-radius: 9999px; font-weight: bold; font-size: 14px; display: inline-block; border: 1px solid #f59e0b;">
                    Sign In to RCAL PIMS &rarr;
                </a>
            </div>

            <div style="background-color: #eff6ff; border: 1px solid #bfdbfe; border-radius: 12px; padding: 16px; margin-bottom: 20px;">
                <h4 style="color: #1e40af; font-size: 13px; margin: 0 0 6px 0; font-weight: bold;">Next Security Steps:</h4>
                <ul style="color: #1e3a8a; font-size: 12px; margin: 0; padding-left: 20px; line-height: 1.6;">
                    <li>Log in using your username or email along with the new password shown above.</li>
                    <li>Head to your <strong>Account Settings</strong> tab immediately to customize your password and verify your contact details.</li>
                    <li>If you did not request this password reset, please contact the Archdiocesan Chancery immediately.</li>
                </ul>
            </div>
        </div>

        <!-- Footer -->
        <div style="background-color: #f1f5f9; padding: 20px 32px; text-align: center; font-size: 11px; color: #64748b; border-top: 1px solid #e2e8f0;">
            <p style="margin: 0 0 4px 0;"><strong>Archdiocese of Lipa — Roman Catholic Archbishop of Lipa</strong></p>
            <p style="margin: 0;">Confidential &amp; protected in compliance with Republic Act No. 10173 (Data Privacy Act of 2012).</p>
        </div>
    </div>
</body>
</html>
