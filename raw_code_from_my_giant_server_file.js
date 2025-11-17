// The main LinkedIn API integration is in server.js, starting around line 1876. This includes:
// POST /api/li/post (line 1877) - Posts content to LinkedIn using the UGC Posts API
// GET /api/li/status (around line 2060) - Checks LinkedIn connection status
// POST /api/li/upload-media (line 2136) - Handles image and video uploads to LinkedIn
// OAuth routes - LinkedIn OAuth authentication and callback handling

// missing stuff from above these lines - this is just the linkedin code inside server.js (actual server file has like 4k lines and its a mess lol - other guide file might help)

// LinkedIn: Post using current Posts API format
app.post('/api/li/post', isAuthenticated, hasActiveSubscription, async (req, res) => {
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
    
    // LinkedIn requires actual member URN. Try to extract from token.
    console.log('[LI] Attempting to get actual member URN...');
    
    let authorUrn = null;
    
    // Use the stored person URN from connection, or get it fresh if needed
    if (li.personUrn && li.personUrn !== 'urn:li:person:me') {
      authorUrn = li.personUrn;
      console.log('[LI] Using stored person URN:', authorUrn);
    } else {
      console.log('[LI] Getting fresh person URN via OpenID Connect...');
      
      try {
        const userinfoResp = await (fetchImpl || fetch)('https://api.linkedin.com/v2/userinfo', {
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
            if (saveUsersToFile) saveUsersToFile();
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
    
    // Prepare data for the newer LinkedIn posts API
    
    // Prepare post data based on whether we have images or not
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
    
    const resp = await (fetchImpl || fetch)('https://api.linkedin.com/v2/ugcPosts', {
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

// LinkedIn connection status for current user
app.get('/api/li/status', isAuthenticated, hasActiveSubscription, async (req, res) => {
  try {
    const userRecord = users && users.get && req.user ? users.get(req.user.id) : null;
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
      const validationResp = await (fetchImpl || fetch)('https://api.linkedin.com/v2/userinfo', {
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
      id: 'unknown',
      personUrn: li.personUrn,
      expiresAt: li.expiresAt
    });
  } catch (e) {
    console.error('[LI] Status check error:', e);
    return res.json({ connected: false, error: 'Status check failed' });
  }
});

app.post('/api/li/disconnect', isAuthenticated, hasActiveSubscription, (req, res) => {
  try {
    const record = users.get(req.user.id) || req.user;
    if (record.socials && record.socials.linkedin) {
      delete record.socials.linkedin;
      users.set(record.id, record);
      if (saveUsersToFile) saveUsersToFile();
      console.log('[LI] LinkedIn account disconnected for user:', record.email);
    }
    res.json({ success: true });
  } catch (e) {
    console.error('[LI] Disconnect error:', e);
    res.status(500).json({ error: 'Failed to disconnect LinkedIn account' });
  }
});

// LinkedIn media upload endpoint (handles both images and videos)
app.post('/api/li/upload-media', isAuthenticated, hasActiveSubscription, linkedinUpload.single('media'), async (req, res) => {
  try {
    console.log('[LI] Upload request received:', {
      hasFile: !!req.file,
      body: req.body,
      headers: req.headers
    });
    
    if (!req.file) {
      console.log('[LI] No file in request');
      return res.status(400).json({ error: 'No image file provided' });
    }

    const record = users.get(req.user.id) || req.user;
    const li = (record.socials && record.socials.linkedin) || {};
    const accessToken = li.accessToken;

    console.log('[LI] User LinkedIn status:', {
      userId: record.id,
      userEmail: record.email,
      hasRecord: !!record,
      hasSocials: !!(record.socials),
      hasLinkedIn: !!(record.socials && record.socials.linkedin),
      hasAccessToken: !!accessToken,
      expiresAt: li.expiresAt,
      linkedinData: record.socials ? Object.keys(record.socials) : 'no socials'
    });

    if (!accessToken) {
      console.log('[LI] No access token found for user:', record.email);
      return res.status(401).json({ error: 'LinkedIn not connected' });
    }

    // Check if token is expired
    if (li.expiresAt && new Date(li.expiresAt) <= new Date()) {
      console.log('[LI] Access token expired for user:', record.email);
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
        const userinfoResp = await (fetchImpl || fetch)('https://api.linkedin.com/v2/userinfo', {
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

    // Step 1: Try the newer Images API first
    console.log('[LI] Step 1: Trying LinkedIn Images API...');
    
    let assetUrn = null;
    
    try {
      // Use UGC Assets API (works with Share on LinkedIn product)
      console.log('[LI] Using UGC Assets API for user posts...');
      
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

      const initResp = await (fetchImpl || fetch)('https://api.linkedin.com/v2/assets?action=registerUpload', {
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
        
        // Check if LinkedIn specifies required headers in the uploadMechanism
        const uploadMechanism = initResult.value.uploadMechanism['com.linkedin.digitalmedia.uploading.MediaUploadHttpRequest'];
        console.log('[LI] Upload mechanism details:', uploadMechanism);
        console.log('[LI] Full MediaUploadHttpRequest object:', JSON.stringify(uploadMechanism, null, 2));
        
        // Build headers for PUT - NO Authorization header for pre-signed URLs!
        const uploadHeaders = {
          'Content-Type': req.file.mimetype || 'image/jpeg'
        };
        
        // Add ONLY headers that LinkedIn explicitly specifies in the uploadMechanism
        if (uploadMechanism.headers) {
          Object.assign(uploadHeaders, uploadMechanism.headers);
          console.log('[LI] Added LinkedIn-specified headers:', uploadMechanism.headers);
        }
        
        console.log('[LI] Final upload headers (NO Authorization for pre-signed URL):', uploadHeaders);
        
        // CRITICAL DEBUG: Log exactly what we're sending
        console.log('[LI] ===== PUT REQUEST DEBUG =====');
        console.log('[LI] Method: PUT');
        console.log('[LI] URL:', uploadUrl);
        console.log('[LI] Headers being sent:', JSON.stringify(uploadHeaders, null, 2));
        console.log('[LI] Body exists?', req.file.buffer instanceof Buffer, req.file.buffer?.length);
        console.log('[LI] Body type:', typeof req.file.buffer);
        console.log('[LI] Body size:', req.file.buffer?.length || 'undefined');
        console.log('[LI] =============================');
        
        // PUT the raw file bytes to the upload URL
        let uploadResp = await (fetchImpl || fetch)(uploadUrl, {
          method: 'PUT',
          headers: uploadHeaders,
          body: req.file.buffer
        });

        if (!uploadResp.ok) {
          const errorText = await uploadResp.text();
          console.error('[LI] Upload failed:', uploadResp.status, errorText);
          console.error('[LI] Response headers:', Object.fromEntries(uploadResp.headers.entries()));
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
        error: 'Failed to upload image to LinkedIn', 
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
    console.error('[LI] Image upload error:', e);
    res.status(500).json({ error: 'Failed to upload image', details: e.message });
  }
});

