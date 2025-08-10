// server.js - Social Glass Backend
const express = require('express');
const cors = require('cors');
const OpenAI = require('openai');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3001;

// Initialize OpenAI
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public')); // Serve your HTML file from public folder

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'OK', message: 'Social Glass API is running' });
});

// Main script generation endpoint
app.post('/api/generate-scripts', async (req, res) => {
  try {
    const { niche, type } = req.body;

    if (!niche || !niche.trim()) {
      return res.status(400).json({ 
        error: 'Niche or profile name is required' 
      });
    }

    console.log(`Generating scripts for ${type}: ${niche}`);

    // Create dynamic prompt based on type
    const prompt = type === 'profile' 
      ? `Generate 5 viral Instagram Reel script ideas inspired by the content style of "${niche}". 
         Analyze what makes their content engaging and create scripts that follow similar patterns.
         Each script should be:
         - 15-30 seconds long
         - Highly engaging with a strong hook in the first 3 seconds
         - Include specific hook, main content, and call-to-action
         - Optimized for Instagram Reels algorithm
         - Include trending elements and engagement tactics
         
         Format each script as:
         Title: [Catchy title]
         Content: [Hook + Main content + CTA with specific details]`
      
      : `Generate 5 viral Instagram Reel script ideas for the "${niche}" niche.
         Each script should be:
         - 15-30 seconds long
         - Highly engaging with a strong hook in the first 3 seconds
         - Include specific hook, main content, and call-to-action
         - Optimized for Instagram Reels algorithm
         - Use current trending formats and engagement tactics
         - Be actionable and valuable to the target audience
         
         Format each script as:
         Title: [Catchy title]
         Content: [Hook + Main content + CTA with specific details]`;

    // Call OpenAI API
    const completion = await openai.chat.completions.create({
      model: "gpt-4",
      messages: [
        {
          role: "system",
          content: "You are a viral content expert who specializes in creating Instagram Reels that get millions of views. You understand trending formats, hooks, and what makes content shareable."
        },
        {
          role: "user",
          content: prompt
        }
      ],
      max_tokens: 1500,
      temperature: 0.8
    });

    const aiResponse = completion.choices[0].message.content;
    
    // Parse the AI response into structured scripts
    const scripts = parseScriptsFromAI(aiResponse);

    // Log success
    console.log(`Successfully generated ${scripts.length} scripts for ${niche}`);

    res.json({
      success: true,
      scripts: scripts,
      query: niche,
      type: type
    });

  } catch (error) {
    console.error('Error generating scripts:', error);
    
    // Return appropriate error message
    if (error.code === 'insufficient_quota') {
      res.status(429).json({
        error: 'API quota exceeded. Please try again later.',
        fallback: true
      });
    } else if (error.code === 'invalid_api_key') {
      res.status(401).json({
        error: 'Invalid API configuration. Please contact support.',
        fallback: true
      });
    } else {
      res.status(500).json({
        error: 'Failed to generate scripts. Please try again.',
        fallback: true
      });
    }
  }
});

// Parse AI response into structured script objects
function parseScriptsFromAI(aiResponse) {
  const scripts = [];
  const sections = aiResponse.split(/\d+\.|Title:|Script \d+/i).filter(s => s.trim());
  
  for (let i = 0; i < sections.length; i++) {
    const section = sections[i].trim();
    if (!section) continue;
    
    // Extract title and content
    const lines = section.split('\n').filter(line => line.trim());
    let title = '';
    let content = '';
    
    for (let j = 0; j < lines.length; j++) {
      const line = lines[j].trim();
      
      if (line.toLowerCase().startsWith('title:')) {
        title = line.replace(/^title:\s*/i, '');
      } else if (line.toLowerCase().startsWith('content:')) {
        content = line.replace(/^content:\s*/i, '');
        // Get remaining lines as content
        const remainingLines = lines.slice(j + 1).map(l => l.trim()).filter(l => l);
        if (remainingLines.length > 0) {
          content += '\n\n' + remainingLines.join('\n');
        }
        break;
      } else if (!title && line) {
        title = line;
      } else if (title && line) {
        content = content ? content + '\n' + line : line;
      }
    }
    
    // Clean up title and content
    title = title.replace(/^["']|["']$/g, '').trim();
    content = content.replace(/^["']|["']$/g, '').trim();
    
    if (title && content) {
      scripts.push({
        title: title,
        content: content
      });
    }
  }
  
  // If parsing failed, create fallback scripts
  if (scripts.length === 0) {
    return createFallbackScripts(aiResponse);
  }
  
  return scripts.slice(0, 5); // Ensure max 5 scripts
}

// Fallback script creation if parsing fails
function createFallbackScripts(rawResponse) {
  // Split by numbers or common patterns
  const parts = rawResponse.split(/(?:\d+\.|\*\*|\n\n)/).filter(p => p.trim().length > 20);
  
  return parts.slice(0, 5).map((part, index) => {
    const lines = part.trim().split('\n');
    const title = lines[0]?.trim() || `Script Idea ${index + 1}`;
    const content = lines.slice(1).join('\n').trim() || part.trim();
    
    return {
      title: title.length > 100 ? title.substring(0, 97) + '...' : title,
      content: content
    };
  });
}

// Fallback endpoint for when API fails
app.post('/api/fallback-scripts', (req, res) => {
  const { niche, type } = req.body;
  
  const fallbackScripts = [
    {
      title: "The Problem-Solution Hook",
      content: `Hook: "If you're struggling with ${niche}, this might be your solution"\n\nContent: Present a common problem in your niche and provide a quick, actionable solution. Use text overlays and engaging visuals.\n\nCTA: "Save this for later and follow for more tips!"`
    },
    {
      title: "Behind the Scenes",
      content: `Hook: "Here's what really happens behind the scenes in ${niche}"\n\nContent: Show the authentic, unfiltered process or reality that people don't usually see.\n\nCTA: "What would you like to see behind the scenes next?"`
    },
    {
      title: "Myth vs Reality",
      content: `Hook: "Everyone thinks ${niche} is about this... but it's actually about this"\n\nContent: Debunk a common misconception with visual proof and clear explanations.\n\nCTA: "Did this surprise you? Share with someone who needs to know!"`
    },
    {
      title: "Quick Tips Carousel",
      content: `Hook: "5 ${niche} tips that changed everything for me"\n\nContent: Rapid-fire tips with on-screen text and smooth transitions. Keep each tip to 3-5 seconds.\n\nCTA: "Which tip will you try first? Let me know below!"`
    },
    {
      title: "Day in the Life",
      content: `Hook: "Day in my life working in ${niche}"\n\nContent: Show a condensed version of your day with time stamps and relevant activities.\n\nCTA: "Follow for more day-in-the-life content!"`
    }
  ];
  
  res.json({
    success: true,
    scripts: fallbackScripts,
    query: niche,
    type: type,
    fallback: true
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Social Glass API running on port ${PORT}`);
  console.log(`📍 Health check: http://localhost:${PORT}/health`);
  console.log(`🎬 Generate scripts: POST http://localhost:${PORT}/api/generate-scripts`);
});

module.exports = app;
