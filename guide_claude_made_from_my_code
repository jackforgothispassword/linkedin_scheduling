# Working LinkedIn Scheduler Implementation

This is a complete, working implementation for posting to LinkedIn (text, images, and videos). This code is battle-tested and currently working in production.

## Table of Contents
1. [Prerequisites](#prerequisites)
2. [Environment Variables](#environment-variables)
3. [Backend Code (Node.js/Express)](#backend-code)
4. [Frontend Code (JavaScript)](#frontend-code)
5. [Integration Notes](#integration-notes)

---

## Prerequisites

### NPM Packages Required
```bash
npm install express express-session multer passport node-fetch
```

### LinkedIn Developer Setup
1. Go to [LinkedIn Developer Portal](https://www.linkedin.com/developers/)
2. Create a new app
3. Request access to "Share on LinkedIn" product
4. Add your OAuth redirect URL: `https://yourdomain.com/api/li/callback`
5. Note your Client ID and Client Secret

### Required Scopes
- `openid` - Get user ID
- `profile` - Get user name
- `w_member_social` - Post on behalf of user

---

## Environment Variables

Add these to your `.env` file:

```bash
LINKEDIN_CLIENT_ID=your_client_id_here
LINKEDIN_CLIENT_SECRET=your_client_secret_here
LINKEDIN_REDIRECT_URL=https://yourdomain.com/api/li/callback
```

---

## Backend Code

### 1. Multer Configuration for LinkedIn Uploads

```javascript
const multer = require('multer');

// Configure multer for LinkedIn uploads (memory storage for raw binary data)
const linkedinUpload = multer({ 
  storage: multer.memoryStorage(),
  limits: { fileSize: 200 * 1024 * 1024 }, // 200MB limit
  fileFilter: (req, file, cb) => {
    try {
      if (file.fieldname === 'media') {
        const isImage = file.mimetype.startsWith('image/');
        const isVideo = file.mimetype.startsWith('video/');
        return cb(null, isImage || isVideo);
      }
      cb(null, false);
    } catch (e) {
      cb(null, false);
    }
  }
});
```

### 2. OAuth Connect Endpoint

```javascript
// LinkedIn OAuth 2.0 connect
app.get('/api/li/connect', isAuthenticated, (req, res) => {
  const clientId = process.env.LINKEDIN_CLIENT_ID;
  const redirectUri = process.env.LINKEDIN_REDIRECT_URL;
  
  console.log('[LI] Connect attempt - credentials check:', {
    hasClientId: !!clientId,
    hasRedirectUri: !!redirectUri,
    redirectUri: redirectUri
  });
  
  if (!clientId) {
    console.error('[LI] Missing LINKEDIN_CLIENT_ID');
    return res.status(500).json({ error: 'LinkedIn CLIENT_ID not configured' });
  }
  
  if (!redirectUri) {
    console.error('[LI] Missing LINKEDIN_REDIRECT_URL');
    return res.status(500).json({ error: 'LinkedIn REDIRECT_URL not configured' });
  }
  
  const state = Math.random().toString(36).substring(2);
  
  if (req.session) {
    req.session.li_state = state;
    req.session.li_return_to = req.query.returnTo || '/linkedin';
  }
  
  // Build the LinkedIn OAuth URL
  const authUrl = 'https://www.linkedin.com/oauth/v2/authorization' +
    '?response_type=code' +
    '&client_id=' + encodeURIComponent(clientId) +
    '&redirect_uri=' + encodeURIComponent(redirectUri) +
    '&scope=' + encodeURIComponent('openid profile w_member_social') +
    '&state=' + encodeURIComponent(state);
  
  console.log('[LI] Redirecting to:', authUrl);
  
  res.redirect(authUrl);
});
```

### 3. OAuth Callback Endpoint

```javascript
// LinkedIn OAuth callback
app.get('/api/li/callback', isAuthenticated, async (req, res) => {
  try {
    const { code, state, error, error_description } = req.query;
    
    console.log('[LI] Callback received:', { code: !!code, state: !!state, error, error_description });
    
    // Handle LinkedIn errors
    if (error) {
      console.error('[LI] LinkedIn OAuth error:', error, error_description);
      return res.status(400).send(`LinkedIn OAuth error: ${error} - ${error_description}`);
    }
    
    if (!code || !state) {
      console.error('[LI] Missing code or state in callback');
      return res.status(400).send('Invalid LinkedIn auth - missing code or state');
    }
    
    if (!req.session || state !== req.session.li_state) {
      console.error('[LI] State mismatch:', { received: state, expected: req.session?.li_state });
      return res.status(400).send('Invalid state parameter - possible CSRF attack');
    }
    
    delete req.session.li_state;
    const clientId = process.env.LINKEDIN_CLIENT_ID;
    const clientSecret = process.env.LINKEDIN_CLIENT_SECRET;
    const redirectUri = process.env.LINKEDIN_REDIRECT_URL;
    
    if (!clientId || !clientSecret) {
      console.error('[LI] Missing LinkedIn credentials');
      return res.status(500).send('LinkedIn not configured - missing credentials');
    }
    
    console.log('[LI] Exchanging code for token...');
    
    // Exchange code for tokens
    const tokenResp = await fetch('https://www.linkedin.com/oauth/v2/accessToken', {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/x-www-form-urlencoded',
        'Accept': 'application/json'
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code: String(code),
        redirect_uri: redirectUri,
        client_id: clientId,
        client_secret: clientSecret
      })
    });
    
    const tokenJson = await tokenResp.json().catch(()=>({}));
    
    if (!tokenResp.ok || !tokenJson.access_token) {
      console.error('[LI] Token exchange failed:', tokenResp.status, tokenJson);
      return res.status(500).send(`LinkedIn token exchange failed: ${tokenResp.status} ${JSON.stringify(tokenJson)}`);
    }
    
    console.log('[LI] Token exchange successful');
    
    const accessToken = tokenJson.access_token;
    const refreshToken = tokenJson.refresh_token || null;
    const expiresIn = Number(tokenJson.expires_in || 0);
    const expiresAt = expiresIn ? new Date(Date.now() + expiresIn * 1000).toISOString() : null;
    
    // Get user info using OpenID Connect userinfo endpoint
    console.log('[LI] Getting user info via OpenID Connect...');
    
    let personUrn = null;
    let userName = 'LinkedIn User';
    
    try {
      const userinfoResp = await fetch('https://api.linkedin.com/v2/userinfo', {
        headers: { 
          'Authorization': `Bearer ${accessToken}`,
          'Accept': 'application/json'
        }
      });
      
      if (userinfoResp.ok) {
        const userinfo = await userinfoResp.json();
        console.log('[LI] OpenID userinfo response:', JSON.stringify(userinfo, null, 2));
        
        // Extract user information
        if (userinfo.sub) {
          personUrn = `urn:li:person:${userinfo.sub}`;
          console.log('[LI] Got person URN from OpenID:', personUrn);
        }
        
        if (userinfo.name) {
          userName = userinfo.name;
          console.log('[LI] Got user name:', userName);
        }
      } else {
        console.log('[LI] OpenID userinfo failed, status:', userinfoResp.status);
        const responseText = await userinfoResp.text();
        console.log('[LI] OpenID userinfo response:', responseText);
      }
    } catch (e) {
      console.log('[LI] Error getting OpenID userinfo:', e.message);
    }
    
    // IMPORTANT: Store this data in your user database/session
    // This example assumes you have a 'users' Map and a user object in req.user
    const record = users.get(req.user.id) || req.user;
    record.socials = record.socials || {};
    record.socials.linkedin = {
      accessToken,
      refreshToken,
      expiresAt,
      personUrn,
      name: userName,
      connectedAt: new Date().toISOString()
    };
    users.set(record.id, record);
    // Save to your database here
    
    console.log('[LI] LinkedIn account connected successfully for user:', record.email);
    
    const dest = (req.session && req.session.li_return_to) || '/linkedin';
    if (req.session) delete req.session.li_return_to;
    res.redirect(dest);
    
  } catch (e) {
    console.error('[LI] Callback error:', e);
    res.status(500).send('Failed to complete LinkedIn auth: ' + e.message);
  }
});
```

### 4. Connection Status Check

```javascript
// LinkedIn connection status for current user
app.get('/api/li/status', isAuthenticated, async (req, res) => {
  try {
    // Get user's LinkedIn data from your database
    const userRecord = users.get(req.user.id);
    const li = userRecord && userRecord.socials && userRecord.socials.linkedin;
    
    if (!li || !li.accessToken) {
      return res.json({ connected: false });
    }

    // Check if token is expired
    const isExpired = li.expiresAt && new Date(li.expiresAt) <= new Date();
    
    if (isExpired) {
      return res.json({ 
        connected: false, 
        error: 'Token expired',
        expiresAt: li.expiresAt
      });
    }

    // Try to validate the token by making a simple API call
    try {
      const validationResp = await fetch('https://api.linkedin.com/v2/userinfo', {
        headers: { 
          'Authorization': `Bearer ${li.accessToken}`,
          'Accept': 'application/json'
        }
      });
      
      if (!validationResp.ok) {
        console.log('[LI] Token validation failed:', validationResp.status);
        return res.json({ 
          connected: false, 
          error: 'Token validation failed',
          status: validationResp.status
        });
      }
    } catch (e) {
      console.log('[LI] Token validation error:', e.message);
      return res.json({ 
        connected: false, 
        error: 'Token validation error'
      });
    }

    return res.json({ 
      connected: true, 
      name: li.name || 'LinkedIn User',
      personUrn: li.personUrn,
      expiresAt: li.expiresAt
    });
  } catch (e) {
    console.error('[LI] Status check error:', e);
    return res.json({ connected: false, error: 'Status check failed' });
  }
});
```

### 5. Disconnect Endpoint

```javascript
// Disconnect LinkedIn account
app.post('/api/li/disconnect', isAuthenticated, (req, res) => {
  try {
    const record = users.get(req.user.id) || req.user;
    if (record.socials && record.socials.linkedin) {
      delete record.socials.linkedin;
      users.set(record.id, record);
      // Save to your database here
      console.log('[LI] LinkedIn account disconnected for user:', record.email);
    }
    res.json({ success: true });
  } catch (e) {
    console.error('[LI] Disconnect error:', e);
    res.status(500).json({ error: 'Failed to disconnect LinkedIn account' });
  }
});
```

### 6. Media Upload Endpoint (Images & Videos)

```javascript
// LinkedIn media upload endpoint (handles both images and videos)
app.post('/api/li/upload-media', isAuthenticated, linkedinUpload.single('media'), async (req, res) => {
  try {
    console.log('[LI] Upload request received:', {
      hasFile: !!req.file,
      body: req.body
    });
    
    if (!req.file) {
      console.log('[LI] No file in request');
      return res.status(400).json({ error: 'No media file provided' });
    }

    const record = users.get(req.user.id) || req.user;
    const li = (record.socials && record.socials.linkedin) || {};
    const accessToken = li.accessToken;

    if (!accessToken) {
      console.log('[LI] No access token found for user');
      return res.status(401).json({ error: 'LinkedIn not connected' });
    }

    // Check if token is expired
    if (li.expiresAt && new Date(li.expiresAt) <= new Date()) {
      console.log('[LI] Access token expired for user');
      return res.status(401).json({ error: 'LinkedIn access token expired. Please reconnect your account.' });
    }

    // Determine media type
    const isVideo = req.file.mimetype.startsWith('video/');
    const mediaType = isVideo ? 'video' : 'image';
    const recipe = isVideo ? 'feedshare-video' : 'feedshare-image';
    
    console.log(`[LI] Starting ${mediaType} upload process...`);
    console.log(`[LI] ${mediaType} file:`, req.file.originalname, req.file.size, 'bytes');

    // Get person URN for the upload
    let personUrn = li.personUrn;
    if (!personUrn || personUrn === 'urn:li:person:me') {
      // Get fresh person URN if needed
      try {
        const userinfoResp = await fetch('https://api.linkedin.com/v2/userinfo', {
          headers: { 
            'Authorization': `Bearer ${accessToken}`,
            'Accept': 'application/json'
          }
        });
        
        if (userinfoResp.ok) {
          const userinfo = await userinfoResp.json();
          if (userinfo.sub) {
            personUrn = `urn:li:person:${userinfo.sub}`;
          }
        }
      } catch (e) {
        console.log('[LI] Error getting person URN for upload:', e.message);
      }
    }

    if (!personUrn) {
      return res.status(400).json({ error: 'Could not determine LinkedIn person URN' });
    }

    // Step 1: Register upload with LinkedIn using UGC Assets API
    console.log('[LI] Using UGC Assets API for user posts...');
    
    let assetUrn = null;
    
    try {
      const registerData = {
        registerUploadRequest: {
          recipes: [`urn:li:digitalmediaRecipe:${recipe}`],
          owner: personUrn,
          serviceRelationships: [{
            relationshipType: "OWNER",
            identifier: "urn:li:userGeneratedContent"
          }]
        }
      };

      const initResp = await fetch('https://api.linkedin.com/v2/assets?action=registerUpload', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
          'X-Restli-Protocol-Version': '2.0.0'
        },
        body: JSON.stringify(registerData)
      });

      if (initResp.ok) {
        const initResult = await initResp.json();
        console.log('[LI] UGC Assets API registered:', initResult);
        
        const uploadUrl = initResult.value.uploadMechanism['com.linkedin.digitalmedia.uploading.MediaUploadHttpRequest'].uploadUrl;
        assetUrn = initResult.value.asset;
        
        // Build headers for PUT - IMPORTANT: NO Authorization header for pre-signed URLs!
        const uploadHeaders = {
          'Content-Type': req.file.mimetype || 'image/jpeg'
        };
        
        // Add ONLY headers that LinkedIn explicitly specifies in the uploadMechanism
        const uploadMechanism = initResult.value.uploadMechanism['com.linkedin.digitalmedia.uploading.MediaUploadHttpRequest'];
        if (uploadMechanism.headers) {
          Object.assign(uploadHeaders, uploadMechanism.headers);
          console.log('[LI] Added LinkedIn-specified headers:', uploadMechanism.headers);
        }
        
        console.log('[LI] Final upload headers (NO Authorization for pre-signed URL):', uploadHeaders);
        
        // PUT the raw file bytes to the upload URL
        let uploadResp = await fetch(uploadUrl, {
          method: 'PUT',
          headers: uploadHeaders,
          body: req.file.buffer
        });

        if (!uploadResp.ok) {
          const errorText = await uploadResp.text();
          console.error('[LI] Upload failed:', uploadResp.status, errorText);
          throw new Error(`Upload failed: ${uploadResp.status} - ${errorText}`);
        }

        if (uploadResp.ok) {
          console.log(`[LI] ${mediaType} uploaded successfully via UGC Assets API`);
        }
      } else {
        const errorText = await initResp.text();
        console.error('[LI] UGC Assets registration failed:', initResp.status, errorText);
        throw new Error(`UGC Assets registration failed: ${initResp.status} - ${errorText}`);
      }
    } catch (e) {
      console.error('[LI] UGC Assets upload failed:', e.message);
      return res.status(500).json({ 
        error: 'Failed to upload media to LinkedIn', 
        details: e.message 
      });
    }

    // Return the asset URN for use in posting
    res.json({ 
      success: true, 
      assetUrn: assetUrn,
      mediaType: mediaType,
      message: `${mediaType} uploaded successfully`
    });

  } catch (e) {
    console.error('[LI] Media upload error:', e);
    res.status(500).json({ error: 'Failed to upload media', details: e.message });
  }
});
```

### 7. Post Endpoint (Text, Images, Videos)

```javascript
// LinkedIn: Post using UGC Posts API format
app.post('/api/li/post', isAuthenticated, async (req, res) => {
  try {
    const text = (req.body?.text || '').toString();
    const imageAssets = req.body?.imageAssets || [];
    const videoAssets = req.body?.videoAssets || [];
    
    if (!text.trim() && imageAssets.length === 0 && videoAssets.length === 0) {
      return res.status(400).json({ error: 'Post content or media is required' });
    }
    
    const record = users.get(req.user.id) || req.user;
    const li = (record.socials && record.socials.linkedin) || {};
    const accessToken = li.accessToken;
    
    if (!accessToken) return res.status(401).json({ error: 'LinkedIn not connected' });
    
    // LinkedIn requires actual member URN, not 'me'
    console.log('[LI] Attempting to get actual member URN...');
    
    let authorUrn = null;
    
    // Use the stored person URN from connection, or get it fresh if needed
    if (li.personUrn && li.personUrn !== 'urn:li:person:me') {
      authorUrn = li.personUrn;
      console.log('[LI] Using stored person URN:', authorUrn);
    } else {
      console.log('[LI] Getting fresh person URN via OpenID Connect...');
      
      try {
        const userinfoResp = await fetch('https://api.linkedin.com/v2/userinfo', {
          headers: { 
            'Authorization': `Bearer ${accessToken}`,
            'Accept': 'application/json'
          }
        });
        
        if (userinfoResp.ok) {
          const userinfo = await userinfoResp.json();
          console.log('[LI] Fresh userinfo response:', JSON.stringify(userinfo, null, 2));
          
          if (userinfo.sub) {
            authorUrn = `urn:li:person:${userinfo.sub}`;
            console.log('[LI] Got fresh person URN:', authorUrn);
            
            // Store it for future use
            record.socials.linkedin.personUrn = authorUrn;
            users.set(record.id, record);
            // Save to your database here
          }
        } else {
          console.log('[LI] Fresh userinfo request failed:', userinfoResp.status);
          return res.status(400).json({
            error: 'Could not get LinkedIn person URN',
            details: 'OpenID Connect userinfo request failed'
          });
        }
      } catch (e) {
        console.log('[LI] Error getting fresh userinfo:', e.message);
        return res.status(500).json({
          error: 'Error getting LinkedIn person URN',
          details: e.message
        });
      }
    }
    
    if (!authorUrn) {
      return res.status(400).json({
        error: 'Could not determine LinkedIn person URN',
        details: 'Please reconnect your LinkedIn account'
      });
    }
    
    // Prepare post data based on whether we have images or videos
    let postData;
    
    if (imageAssets.length > 0 || videoAssets.length > 0) {
      console.log('[LI] Creating post with', imageAssets.length, 'image(s) and', videoAssets.length, 'video(s)');
      
      // Post with media (images and/or videos)
      const allAssets = [...imageAssets, ...videoAssets];
      const hasImages = imageAssets.length > 0;
      const hasVideos = videoAssets.length > 0;
      
      // Determine media category based on content
      let shareMediaCategory = "NONE";
      if (hasVideos) {
        shareMediaCategory = "VIDEO";
      } else if (hasImages) {
        shareMediaCategory = "IMAGE";
      }
      
      postData = {
        author: authorUrn,
        lifecycleState: "PUBLISHED",
        specificContent: {
          "com.linkedin.ugc.ShareContent": {
            shareCommentary: {
              text: text
            },
            shareMediaCategory: shareMediaCategory,
            media: allAssets.map(assetUrn => ({
              status: "READY",
              description: {
                text: hasVideos ? "Video" : "Image"
              },
              media: assetUrn,
              title: {
                text: hasVideos ? "Video" : "Image"
              }
            }))
          }
        },
        visibility: {
          "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC"
        }
      };
    } else {
      console.log('[LI] Creating text-only post');
      
      // Text-only post
      postData = {
        author: authorUrn,
        lifecycleState: "PUBLISHED",
        specificContent: {
          "com.linkedin.ugc.ShareContent": {
            shareCommentary: {
              text: text
            },
            shareMediaCategory: "NONE"
          }
        },
        visibility: {
          "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC"
        }
      };
    }
    
    console.log('[LI] UGC post data:', JSON.stringify(postData, null, 2));
    
    const resp = await fetch('https://api.linkedin.com/v2/ugcPosts', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        'X-Restli-Protocol-Version': '2.0.0'
      },
      body: JSON.stringify(postData)
    });
    
    const responseText = await resp.text();
    console.log('[LI] LinkedIn API response:', resp.status, responseText);
    
    let j = {};
    try {
      j = JSON.parse(responseText);
    } catch (e) {
      console.log('[LI] Non-JSON response:', responseText);
    }
    
    if (!resp.ok) {
      console.error('[LI] LinkedIn post failed:', resp.status, j);
      console.error('[LI] Request data that failed:', JSON.stringify(postData, null, 2));
      console.error('[LI] Full response:', responseText);
      return res.status(resp.status).json({ 
        error: 'LinkedIn post failed', 
        details: j,
        status: resp.status,
        requestData: postData,
        fullResponse: responseText
      });
    }
    
    console.log('[LI] Post successful:', j);
    return res.json({ success: true, id: j.id || null });
    
  } catch (e) {
    console.error('[LI] Post error:', e);
    return res.status(500).json({ error: 'Failed to post to LinkedIn', details: e.message });
  }
});
```

---

## Frontend Code

### HTML Structure

```html
<!-- Connection Status -->
<div class="connection-status">
  <div id="statusIndicator" class="status-indicator disconnected"></div>
  <span id="statusText">Not connected to LinkedIn</span>
</div>

<button id="connectBtn" onclick="connectLinkedIn()">
  <i class="fab fa-linkedin"></i> Connect LinkedIn
</button>

<button id="disconnectBtn" onclick="disconnectLinkedIn()" style="display: none;">
  Disconnect
</button>

<!-- Content Editor -->
<div id="composer" contenteditable="true" placeholder="What do you want to talk about?"></div>

<!-- Character Counter -->
<div class="char-counter">
  <span id="charCount">0</span> / 1300 characters
</div>

<!-- Image/Video Preview Grid -->
<div id="imagePreviewGrid"></div>

<!-- File Upload Buttons -->
<input type="file" id="imageInput" accept="image/*" multiple style="display: none;">
<input type="file" id="videoInput" accept="video/*" style="display: none;">

<button onclick="document.getElementById('imageInput').click()">
  <i class="fas fa-image"></i> Add Images
</button>

<button onclick="document.getElementById('videoInput').click()">
  <i class="fas fa-video"></i> Add Video
</button>

<!-- Post Button -->
<button onclick="postLinkedIn()" class="primary-button">
  <i class="fab fa-linkedin"></i> Post to LinkedIn
</button>
```

### JavaScript Code

```javascript
// Global variables
let uploadedImages = [];
let uploadedVideos = [];
let userMeta = {
  name: 'Your Name',
  title: 'Professional Title',
  avatar: ''
};

// Initialize on page load
document.addEventListener('DOMContentLoaded', function() {
  // Check LinkedIn connection status
  refreshLinkedInStatus();
  
  // Set up event listeners
  document.getElementById('imageInput').addEventListener('change', handleImageSelect);
  document.getElementById('videoInput').addEventListener('change', handleVideoSelect);
  
  // Update character counter
  const composer = document.getElementById('composer');
  composer.addEventListener('input', updateCounter);
});

// Connection Management
async function refreshLinkedInStatus() {
  try {
    const response = await fetch('/api/li/status');
    const data = await response.json();
    
    const statusIndicator = document.getElementById('statusIndicator');
    const statusText = document.getElementById('statusText');
    const connectBtn = document.getElementById('connectBtn');
    const disconnectBtn = document.getElementById('disconnectBtn');
    
    if (data.connected) {
      statusIndicator.classList.remove('disconnected');
      statusText.textContent = 'Connected to LinkedIn';
      connectBtn.style.display = 'none';
      disconnectBtn.style.display = 'inline-flex';
      
      userMeta.name = data.name || 'Your Name';
    } else {
      statusIndicator.classList.add('disconnected');
      statusText.textContent = 'Not connected to LinkedIn';
      connectBtn.style.display = 'inline-flex';
      disconnectBtn.style.display = 'none';
    }
  } catch (error) {
    console.error('Failed to check LinkedIn status:', error);
  }
}

function connectLinkedIn() {
  window.location.href = '/api/li/connect?returnTo=' + encodeURIComponent(window.location.pathname);
}

async function disconnectLinkedIn() {
  if (!confirm('Are you sure you want to disconnect your LinkedIn account?')) {
    return;
  }
  
  try {
    const response = await fetch('/api/li/disconnect', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    });
    
    if (response.ok) {
      showToast('LinkedIn account disconnected successfully!', 'success');
      refreshLinkedInStatus();
    } else {
      showToast('Failed to disconnect LinkedIn account', 'error');
    }
  } catch (error) {
    console.error('Disconnect error:', error);
    showToast('Error disconnecting LinkedIn account', 'error');
  }
}

// Image Upload
function handleImageSelect(event) {
  const files = Array.from(event.target.files);
  files.forEach(file => uploadImage(file));
  event.target.value = ''; // Reset input
}

async function uploadImage(file) {
  // Validate file
  if (!file.type.startsWith('image/')) {
    showToast('Please select image files only', 'error');
    return;
  }

  if (file.size > 10 * 1024 * 1024) { // 10MB limit for images
    showToast('Image size must be less than 10MB', 'error');
    return;
  }

  // Create preview element
  const previewId = 'preview-' + Date.now();
  const previewGrid = document.getElementById('imagePreviewGrid');
  
  const previewDiv = document.createElement('div');
  previewDiv.className = 'image-preview';
  previewDiv.id = previewId;
  
  const img = document.createElement('img');
  img.src = URL.createObjectURL(file);
  
  const removeBtn = document.createElement('button');
  removeBtn.className = 'remove-image';
  removeBtn.innerHTML = '<i class="fas fa-times"></i>';
  removeBtn.onclick = () => removeImage(previewId);
  
  const progressDiv = document.createElement('div');
  progressDiv.className = 'image-upload-progress';
  progressDiv.innerHTML = `
    <div class="upload-spinner"></div>
    <div style="font-size: 12px; color: #666;">Uploading...</div>
  `;
  
  previewDiv.appendChild(img);
  previewDiv.appendChild(removeBtn);
  previewDiv.appendChild(progressDiv);
  previewGrid.appendChild(previewDiv);

  try {
    // Upload to server
    const formData = new FormData();
    formData.append('media', file);
    
    console.log('[LI] Uploading file:', {
      name: file.name,
      size: file.size,
      type: file.type
    });

    const response = await fetch('/api/li/upload-media', {
      method: 'POST',
      body: formData
    });

    const result = await response.json();

    if (result.success) {
      // Store the asset URN
      uploadedImages.push({
        id: previewId,
        assetUrn: result.assetUrn,
        file: file
      });
      
      // Remove progress indicator
      progressDiv.remove();
      showToast('Image uploaded successfully!', 'success');
    } else {
      throw new Error(result.error || 'Upload failed');
    }
  } catch (error) {
    console.error('Image upload error:', error);
    previewDiv.remove();
    
    if (error.message.includes('LinkedIn not connected') || error.message.includes('Token expired')) {
      showToast('LinkedIn connection expired. Please reconnect your account.', 'error');
      setTimeout(() => refreshLinkedInStatus(), 1000);
    } else {
      showToast('Failed to upload image: ' + error.message, 'error');
    }
  }
}

// Video Upload
function handleVideoSelect(event) {
  const files = Array.from(event.target.files);
  files.forEach(file => uploadVideo(file));
  event.target.value = ''; // Reset input
}

async function uploadVideo(file) {
  // Validate file
  if (!file.type.startsWith('video/')) {
    showToast('Please select video files only', 'error');
    return;
  }

  if (file.size > 200 * 1024 * 1024) { // 200MB limit for videos
    showToast('Video size must be less than 200MB', 'error');
    return;
  }

  // Create preview element
  const previewId = 'preview-' + Date.now();
  const previewGrid = document.getElementById('imagePreviewGrid');
  
  const previewDiv = document.createElement('div');
  previewDiv.className = 'image-preview';
  previewDiv.id = previewId;
  
  const video = document.createElement('video');
  video.src = URL.createObjectURL(file);
  video.controls = true;
  video.style.width = '100%';
  video.style.height = '100%';
  video.style.objectFit = 'cover';
  
  const removeBtn = document.createElement('button');
  removeBtn.className = 'remove-image';
  removeBtn.innerHTML = '<i class="fas fa-times"></i>';
  removeBtn.onclick = () => removeVideo(previewId);
  
  const progressDiv = document.createElement('div');
  progressDiv.className = 'image-upload-progress';
  progressDiv.innerHTML = `
    <div class="upload-spinner"></div>
    <div style="font-size: 12px; color: #666;">Uploading video...</div>
  `;
  
  previewDiv.appendChild(video);
  previewDiv.appendChild(removeBtn);
  previewDiv.appendChild(progressDiv);
  previewGrid.appendChild(previewDiv);

  try {
    // Upload to server
    const formData = new FormData();
    formData.append('media', file);
    
    console.log('[LI] Uploading video:', {
      name: file.name,
      size: file.size,
      type: file.type
    });

    const response = await fetch('/api/li/upload-media', {
      method: 'POST',
      body: formData
    });

    const result = await response.json();

    if (result.success) {
      // Store the asset URN
      uploadedVideos.push({
        id: previewId,
        assetUrn: result.assetUrn,
        file: file
      });
      
      // Remove progress indicator
      progressDiv.remove();
      showToast('Video uploaded successfully!', 'success');
    } else {
      throw new Error(result.error || 'Upload failed');
    }
  } catch (error) {
    console.error('Video upload error:', error);
    previewDiv.remove();
    
    if (error.message.includes('LinkedIn not connected') || error.message.includes('Token expired')) {
      showToast('LinkedIn connection expired. Please reconnect your account.', 'error');
      setTimeout(() => refreshLinkedInStatus(), 1000);
    } else {
      showToast('Failed to upload video: ' + error.message, 'error');
    }
  }
}

// Remove media
function removeImage(previewId) {
  const previewElement = document.getElementById(previewId);
  if (previewElement) {
    previewElement.remove();
  }
  uploadedImages = uploadedImages.filter(img => img.id !== previewId);
}

function removeVideo(previewId) {
  const previewElement = document.getElementById(previewId);
  if (previewElement) {
    previewElement.remove();
  }
  uploadedVideos = uploadedVideos.filter(video => video.id !== previewId);
}

function clearImages() {
  uploadedImages = [];
  document.getElementById('imagePreviewGrid').innerHTML = '';
}

function clearVideos() {
  uploadedVideos = [];
}

// Character counter
function updateCounter() {
  const composer = document.getElementById('composer');
  const text = composer.innerText || '';
  document.getElementById('charCount').textContent = text.length;
}

function getTextContent() {
  const composer = document.getElementById('composer');
  return (composer.innerText || '').trim();
}

// Posting
function postLinkedIn() {
  const text = getTextContent().trim();
  if (!text && uploadedImages.length === 0 && uploadedVideos.length === 0) {
    showToast('Write something or add media first', 'error');
    return;
  }
  
  if (text.length > 1300) {
    showToast('Post exceeds 1300 characters', 'error');
    return;
  }
  
  // Show confirmation
  const mediaText = [];
  if (uploadedImages.length > 0) mediaText.push(`${uploadedImages.length} image(s)`);
  if (uploadedVideos.length > 0) mediaText.push(`${uploadedVideos.length} video(s)`);
  const mediaSummary = mediaText.length > 0 ? ` with ${mediaText.join(' and ')}` : '';
  
  if (!confirm(`Post this to LinkedIn now${mediaSummary}?`)) {
    return;
  }
  
  // Post to LinkedIn
  postToLinkedIn(text, uploadedImages, uploadedVideos);
}

async function postToLinkedIn(text, images, videos) {
  try {
    const imageAssets = images.map(img => img.assetUrn);
    const videoAssets = videos.map(video => video.assetUrn);
    
    const response = await fetch('/api/li/post', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ 
        text,
        imageAssets,
        videoAssets
      })
    });
    
    const data = await response.json();
    
    console.log('[LI] Post response:', response.status, data);
    
    if (response.ok && data.success) {
      console.log('[LI] Post successful, clearing content...');
      showToast('LinkedIn post published successfully!');
      clearContent();
      clearImages();
      clearVideos();
    } else if (response.status === 401) {
      if (confirm('Connect your LinkedIn account to post. Continue?')) {
        window.location.href = '/api/li/connect';
      }
    } else {
      showToast(data.error || 'Failed to post to LinkedIn', 'error');
    }
  } catch (error) {
    console.error('[LI] Post error:', error);
    showToast('Failed to post to LinkedIn: ' + error.message, 'error');
  }
}

function clearContent() {
  const composer = document.getElementById('composer');
  composer.innerHTML = '';
  updateCounter();
}

// Utility function for toast notifications
function showToast(message, type = 'info') {
  // Implement your own toast notification system
  console.log(`[Toast ${type}]:`, message);
  alert(message); // Simple fallback
}
```

---

## Integration Notes

### Important Considerations

1. **User Authentication**: This code assumes you have user authentication middleware (`isAuthenticated`). Adapt to your auth system.

2. **User Storage**: The code uses a `users` Map for storage. Replace with your database:
   ```javascript
   // Replace these lines with your database calls:
   const record = users.get(req.user.id);
   users.set(record.id, record);
   ```

3. **Session Management**: Uses `express-session` for OAuth state. Make sure sessions are configured:
   ```javascript
   app.use(session({
     secret: 'your-session-secret',
     resave: false,
     saveUninitialized: false
   }));
   ```

4. **Error Handling**: The code includes comprehensive error logging. Keep these console.log statements for debugging.

5. **LinkedIn API Limits**:
   - Images: Max 10MB each
   - Videos: Max 200MB each (LinkedIn may have additional limits)
   - Text: Max 1300 characters for posts
   - Media: Up to 9 images or 1 video per post

6. **Token Expiration**: LinkedIn access tokens typically expire after 60 days. The code checks for expiration and prompts users to reconnect.

7. **Media Upload Flow**:
   - Client uploads image/video to your server (`/api/li/upload-media`)
   - Server registers upload with LinkedIn (gets asset URN and upload URL)
   - Server uploads media binary to LinkedIn's pre-signed URL
   - Server returns asset URN to client
   - Client includes asset URNs when posting

8. **Person URN**: LinkedIn requires a person URN (not 'me') for posting. The code handles this automatically using OpenID Connect's userinfo endpoint.

### Common Issues & Solutions

**Issue**: "Could not determine LinkedIn person URN"
- **Solution**: Make sure you're requesting the `openid` scope during OAuth

**Issue**: Media upload fails with 403
- **Solution**: Don't include Authorization header when PUTting to the pre-signed upload URL

**Issue**: Post fails with "Invalid author"
- **Solution**: Ensure you're using the full URN format: `urn:li:person:{sub}` from the userinfo endpoint

**Issue**: Token expired
- **Solution**: Store `expiresAt` and prompt users to reconnect before it expires

### Testing

1. Test with text-only posts first
2. Test with single image
3. Test with multiple images (up to 9)
4. Test with video (ensure proper format: MP4 H.264)
5. Test token expiration handling
6. Test connection/disconnection flow

---

## API Reference

### LinkedIn API Endpoints Used

- **OAuth**: `https://www.linkedin.com/oauth/v2/authorization`
- **Token Exchange**: `https://www.linkedin.com/oauth/v2/accessToken`
- **User Info**: `https://api.linkedin.com/v2/userinfo` (OpenID Connect)
- **Register Upload**: `https://api.linkedin.com/v2/assets?action=registerUpload`
- **Create Post**: `https://api.linkedin.com/v2/ugcPosts`

### Headers Required

Most LinkedIn API calls need:
```javascript
headers: {
  'Authorization': `Bearer ${accessToken}`,
  'Content-Type': 'application/json',
  'X-Restli-Protocol-Version': '2.0.0'
}
```

Exception: The media upload PUT request should NOT include the Authorization header.

---

## License

This code is provided as-is for reference. Adapt it to your needs and ensure you comply with LinkedIn's API Terms of Service and Developer Agreement.

---

## Questions?

If you encounter issues:
1. Check the console logs (both server and browser)
2. Verify your LinkedIn app has the correct permissions
3. Ensure your OAuth redirect URL matches exactly
4. Check that tokens haven't expired
5. Verify environment variables are set correctly

Good luck with your LinkedIn scheduler! 🚀
