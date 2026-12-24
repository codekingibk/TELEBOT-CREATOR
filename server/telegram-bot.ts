
import { Telegraf, Markup } from 'telegraf';
import axios from 'axios';

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || '';
const OWNER_ID = parseInt(process.env.TELEGRAM_OWNER_ID || '0', 10);
const VERIFICATION_TOKEN = process.env.VERIFICATION_TOKEN || 'TELEBOT-2025-VERIFY';
const WEBSITE_URL = process.env.WEBSITE_URL || 'https://telebot-creator.vercel.app';
const GROUP_CHAT_ID = process.env.GROUP_CHAT_ID || '';

const WELCOME_MESSAGE = `🔐 *TELEBOT CREATOR ACCOUNT VERIFICATION* 🔐

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

🤖 *VERIFICATION TOKEN:*
\`${VERIFICATION_TOKEN}\`

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

📋 *HOW TO VERIFY:*
1️⃣ Go to TELEBOT CREATOR and register
2️⃣ Enter your registered email
3️⃣ Copy the token above
4️⃣ Paste the token
5️⃣ Get full access! 🎉

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

⚡ *BENEFITS:*
✅ Generate telegram bots using natural language
✅ Priority AI assistance
✅ Advanced features
✅ Access to exclusive tools

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

💫 *Join → Verify → Create!*
*Your journey to bot mastery starts here!* 🚀

#TELEBOTVERIFY #BotCreator #AIpowered`;

let bot: Telegraf | null = null;
let pingInterval: NodeJS.Timeout | null = null;

export async function startTelegramBot() {
  if (bot) {
    console.log('⚠️ Telegram bot already running');
    return;
  }

  if (!BOT_TOKEN) {
    console.warn('TELEGRAM_BOT_TOKEN is not set - Telegram verification bot disabled');
    return;
  }

  try {
    bot = new Telegraf(BOT_TOKEN);

    // Start command
    bot.start((ctx) => {
      const firstName = ctx.from.first_name || 'User';
      const userId = ctx.from.id;
      
      ctx.replyWithMarkdown(
        `🚀 *Welcome to TELEBOT CREATOR OFFICIAL BOT, ${firstName}!* 🚀\n\n` +
        `I'm your AI-powered assistant for creating Telegram bots!\n\n` +
        `*Your Telegram ID:* \`${userId}\`\n\n` +
        `*What I can do:*\n` +
        `💬 Chat with AI (DeepSeek)\n` +
        `🔍 GitHub Profile Search\n` +
        `🎯 Account Verification\n` +
        `🛠 Access to exclusive tools\n\n` +
        `Use /menu to see all commands!\n\n` +
        `*Creator:* @Edwardtech01\n` +
        `*Website:* ${WEBSITE_URL}`,
        Markup.inlineKeyboard([
          [Markup.button.url('Visit Website', WEBSITE_URL)],
          [Markup.button.callback('📋 Menu', 'menu')]
        ])
      );
    });

    // Menu command
    bot.command('menu', (ctx) => showMenu(ctx));
    bot.action('menu', (ctx) => {
      ctx.answerCbQuery();
      showMenu(ctx);
    });

    // Verify command
    bot.command(['verify', 'token'], (ctx) => {
      ctx.replyWithMarkdown(WELCOME_MESSAGE);
    });

    bot.action('verify', (ctx) => {
      ctx.answerCbQuery();
      ctx.replyWithMarkdown(WELCOME_MESSAGE);
    });

    // Get Telegram ID
    bot.command('myid', (ctx) => {
      const userId = ctx.from.id;
      ctx.replyWithMarkdown(
        `🆔 *Your Telegram Information:*\n\n` +
        `*User ID:* \`${userId}\`\n` +
        `*Username:* @${ctx.from.username || 'None'}\n` +
        `*First Name:* ${ctx.from.first_name || 'Unknown'}\n\n` +
        `Copy your User ID to register on TELEBOT CREATOR!`
      );
    });

    // GitHub profile search
    bot.command('github', async (ctx) => {
      const username = ctx.message.text.split(' ')[1];
      
      if (!username) {
        return ctx.reply('❌ Please provide a GitHub username!\nExample: /github octocat');
      }
      
      try {
        ctx.reply('🔍 Searching GitHub...');
        
        const response = await axios.get(`https://api.github.com/users/${username}`, {
          timeout: 10000,
          headers: { 'User-Agent': 'TeleBot-Creator' }
        });
        
        const user = response.data;
        
        const message = `👨‍💻 *GitHub Profile: ${user.login}*\n\n` +
          `*Name:* ${user.name || 'N/A'}\n` +
          `*Bio:* ${user.bio || 'No bio'}\n` +
          `*Company:* ${user.company || 'N/A'}\n` +
          `*Location:* ${user.location || 'N/A'}\n\n` +
          `📊 *Stats:*\n` +
          `└ Repos: ${user.public_repos}\n` +
          `└ Followers: ${user.followers}\n` +
          `└ Following: ${user.following}\n\n` +
          `🔗 [View Profile](${user.html_url})`;
        
        ctx.replyWithMarkdown(message);
      } catch (error: any) {
        ctx.reply(`❌ Error: ${error.response?.status === 404 ? 'User not found' : 'Failed to fetch profile'}`);
      }
    });

    bot.action('github', (ctx) => {
      ctx.answerCbQuery();
      ctx.reply('🔍 GitHub Profile Search\n\nUsage: /github <username>\nExample: /github octocat');
    });

    // Help command
    bot.command('help', (ctx) => {
      ctx.replyWithMarkdown(
        `🆘 *TELEBOT CREATOR BOT HELP*\n\n` +
        `*About:*\n` +
        `I'm the official bot for TELEBOT CREATOR - an AI-powered platform for creating Telegram bots!\n\n` +
        `*Features:*\n` +
        `✅ AI Chat powered by DeepSeek\n` +
        `✅ GitHub profile search\n` +
        `✅ Account verification\n` +
        `✅ Access to tools\n\n` +
        `*Need Support?*\n` +
        `Contact: @Edwardtech01\n` +
        `Website: ${WEBSITE_URL}\n\n` +
        `Use /menu to see all commands!`
      );
    });

    // AI Chat handler
    bot.on('text', async (ctx) => {
      const message = ctx.message.text;
      
      // Skip if it's a command
      if (message.startsWith('/')) return;
      
      try {
        await ctx.sendChatAction('typing');
        
        const apiUrl = `https://api.zenzxz.my.id/api/ai/chatai?query=${encodeURIComponent(message)}&model=deepseek-v3`;
        const response = await axios.get(apiUrl, { timeout: 30000 });
        
        if (response.data && response.data.result) {
          await ctx.reply(response.data.result);
        } else {
          await ctx.reply('🤖 AI: Sorry, I could not process your request. Please try again!');
        }
      } catch (error) {
        console.error('AI Chat Error:', error);
        await ctx.reply('❌ Sorry, AI service is temporarily unavailable. Please try again later.');
      }
    });

    // Handle new chat members - Welcome each new member individually
    bot.on('new_chat_members', async (ctx) => {
      const newMembers = ctx.message.new_chat_members;
      
      for (const member of newMembers) {
        if (!member.is_bot) {
          try {
            await ctx.replyWithMarkdown(WELCOME_MESSAGE);
            console.log(`[${new Date().toISOString()}] New member joined: ${member.first_name} (${member.id})`);
          } catch (error) {
            console.error('Error sending welcome message:', error);
          }
        }
      }
    });

    // Error handling
    bot.catch((err: any, ctx: any) => {
      console.error('Bot error:', err);
      ctx.reply('❌ An error occurred. Please try again or contact @Edwardtech01');
    });

    // Launch bot
    await bot.launch();
    
    console.log('✅ TELEBOT CREATOR Official Bot is running!');
    console.log('Bot username: @zozov1_bot');
    console.log('Bot Token:', BOT_TOKEN ? '✓ Set' : '✗ Missing');
    console.log('Owner ID:', OWNER_ID);
    console.log('Group Chat ID:', GROUP_CHAT_ID);
    console.log('Creator: @Edwardtech01');

    // Start pinging
    startPinging();

    // Enable graceful stop
    process.once('SIGINT', () => stopTelegramBot());
    process.once('SIGTERM', () => stopTelegramBot());

  } catch (error: any) {
    console.error('❌ Failed to start Telegram bot:', error.message);
    console.error('Full error:', error);
  }
}

export function stopTelegramBot() {
  if (bot) {
    console.log('Stopping Telegram bot...');
    bot.stop('SIGTERM');
    bot = null;
  }
  
  if (pingInterval) {
    clearInterval(pingInterval);
    pingInterval = null;
  }
}

function showMenu(ctx: any) {
  ctx.replyWithMarkdown(
    `📋 *TELEBOT CREATOR BOT MENU*\n\n` +
    `*Commands:*\n` +
    `/start - Welcome message\n` +
    `/menu - Show this menu\n` +
    `/verify - Get verification token\n` +
    `/token - Same as /verify\n` +
    `/github <username> - GitHub profile search\n` +
    `/myid - Get your Telegram ID\n` +
    `/help - Get help\n\n` +
    `*AI Chat:*\n` +
    `Just send me any message and I'll respond using AI!\n\n` +
    `*Creator:* @Edwardtech01`,
    Markup.inlineKeyboard([
      [Markup.button.url('Visit Website', WEBSITE_URL)],
      [Markup.button.callback('🔍 GitHub Search', 'github')],
      [Markup.button.callback('🔐 Verify', 'verify')]
    ])
  );
}

async function pingWebsite() {
  try {
    const response = await axios.get(`${WEBSITE_URL}/api/health`, { timeout: 10000 });
    console.log(`[${new Date().toISOString()}] Website ping: ${response.data.status}`);
  } catch (error: any) {
    console.error(`[${new Date().toISOString()}] Website ping failed:`, error.message);
    
    if (OWNER_ID && bot) {
      try {
        await bot.telegram.sendMessage(
          OWNER_ID,
          `⚠️ *Website Alert*\n\nTELEBOT CREATOR website appears to be down!\n\nTime: ${new Date().toLocaleString()}`,
          { parse_mode: 'Markdown' }
        );
      } catch (err) {
        console.error('Failed to send alert to owner:', err);
      }
    }
  }
}

function startPinging() {
  // Initial ping after 5 seconds
  setTimeout(pingWebsite, 5000);
  
  // Then ping every minute
  pingInterval = setInterval(pingWebsite, 60000);
}
