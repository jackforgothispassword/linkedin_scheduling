
This guide will help you set up LinkedIn posting functionality for your app.

## Overview

Your app now includes:
- ✅ **Dedicated LinkedIn Composer** (`/linkedin`) - separate from X/Twitter composer
- ✅ **LinkedIn OAuth 2.0 Authentication** - users can connect their LinkedIn accounts
- ✅ **LinkedIn Posting API** - post text content to LinkedIn
- ✅ **Connection Status Checking** - verify LinkedIn account connections
- ✅ **LinkedIn-specific UI** - professional LinkedIn-style preview

## Setup Steps

### 1. Create LinkedIn Developer Application

1. Visit the [LinkedIn Developer Portal](https://www.linkedin.com/developers/)
2. Sign in with your LinkedIn account
3. Click **"Create App"**
4. Fill in the required details:
   - **App name**: Your app name (e.g., "PlanMakePost")
   - **LinkedIn Page**: Select or create a LinkedIn page for your company
   - **Privacy policy URL**: Your app's privacy policy
   - **App logo**: Upload a logo (optional)
   - **Legal agreement**: Accept LinkedIn's terms

### 2. Configure App Settings

1. In your LinkedIn app dashboard, go to the **"Auth"** tab
2. Add your redirect URL:
   ```
   https://yourdomain.com/api/li/callback
   ```
   (Replace `yourdomain.com` with your actual domain)

3. Note down these credentials from the **"Auth"** tab:
   - **Client ID**
   - **Client Secret**

### 3. Request Required Permissions

LinkedIn posting requires specific permissions. In your app settings:

1. Go to **"Products"** tab
2. Request access to **"Share on LinkedIn"** product
3. This grants the following scopes:
   - `r_liteprofile` - Read user's basic profile
   - `r_emailaddress` - Read user's email address  
   - `w_member_social` - Post content on behalf of the user

**Note**: The `w_member_social` permission is required for posting and may require LinkedIn approval for production use.

### 4. Set Environment Variables

Add these environment variables to your hosting platform (Railway, Heroku, etc.):

```bash
LINKEDIN_CLIENT_ID=your_linkedin_client_id
LINKEDIN_CLIENT_SECRET=your_linkedin_client_secret
LINKEDIN_REDIRECT_URL=https://yourdomain.com/api/li/callback
```

### 5. Test the Integration

1. **Deploy your app** with the new environment variables
2. **Navigate to** `/linkedin` in your app
3. **Click "Connect LinkedIn"** to test the OAuth flow
4. **Authorize your app** on LinkedIn
5. **Test posting** by writing content and clicking "Post to LinkedIn"

## How It Works

### Authentication Flow
1. User clicks "Connect LinkedIn" → redirects to LinkedIn OAuth
2. User authorizes your app → LinkedIn redirects back with authorization code
3. Your server exchanges code for access token → stores token for user
4. User can now post content to LinkedIn through your app

### Posting Flow
1. User writes content in LinkedIn composer
2. Clicks "Post to LinkedIn"
3. Your server sends POST request to LinkedIn's UGC Posts API
4. LinkedIn publishes the post on user's behalf
5. User sees success confirmation

## API Endpoints

Your app now includes these LinkedIn endpoints:

- `GET /linkedin` - LinkedIn composer page
- `GET /api/li/connect` - Start LinkedIn OAuth flow
- `GET /api/li/callback` - LinkedIn OAuth callback
- `GET /api/li/status` - Check LinkedIn connection status
- `POST /api/li/post` - Post content to LinkedIn

## LinkedIn API Limitations

### Content Limits
- **Text**: Up to 1,300 characters per post
- **Media**: Images supported (videos require additional setup)
- **Hashtags**: Supported
- **Links**: Will be automatically shortened by LinkedIn

### Rate Limits
- LinkedIn has API rate limits (varies by endpoint)
- Monitor your usage in the LinkedIn Developer Portal
- Implement proper error handling for rate limit responses

### Permissions
- `w_member_social` permission required for posting
- May require LinkedIn review for production apps
- Consider applying for additional permissions if needed

## Troubleshooting

### Common Issues

1. **"LinkedIn not configured" error**
   - Check that `LINKEDIN_CLIENT_ID` and `LINKEDIN_CLIENT_SECRET` are set
   - Verify environment variables are properly deployed

2. **OAuth redirect mismatch**
   - Ensure `LINKEDIN_REDIRECT_URL` matches exactly what's configured in LinkedIn app
   - Check that the URL uses HTTPS in production

3. **"Insufficient permissions" error**
   - Verify that your LinkedIn app has `w_member_social` permission
   - Check that the user granted all required permissions during OAuth

4. **Posts not appearing**
   - LinkedIn posts may take a few minutes to appear
   - Check LinkedIn's API status page for any outages
   - Verify the access token is still valid

### Testing in Development

For local development, you can use:
```
LINKEDIN_REDIRECT_URL=http://localhost:3000/api/li/callback
```

Make sure to add this URL to your LinkedIn app's redirect URLs list.

## Next Steps

### Potential Enhancements

1. **Media Upload Support**
   - LinkedIn supports image uploads
   - Can be added to the composer for richer posts

2. **Analytics Integration**
   - LinkedIn provides post analytics
   - Could show engagement metrics in your app

3. **Scheduled Posts**
   - Implement post scheduling for LinkedIn
   - Similar to existing X/Twitter scheduling

4. **Company Page Posting**
   - Extend to support posting on company pages
   - Requires additional LinkedIn permissions

## Support

- **LinkedIn API Documentation**: https://docs.microsoft.com/en-us/linkedin/
- **LinkedIn Developer Community**: https://www.linkedin.com/help/linkedin/answer/a1344243
- **Your App's LinkedIn Integration**: Check `/linkedin` page for user-facing features

---

**Note**: This integration focuses on personal LinkedIn posting. For company page posting or advanced features, additional LinkedIn permissions and setup may be required.
