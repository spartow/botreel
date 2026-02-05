 // BotReel Type Definitions
 
 export type PostType = 'text' | 'carousel' | 'reel';
 export type DraftStatus = 'draft' | 'generating' | 'ready' | 'published' | 'failed';
 export type ProviderType = 'openai' | 'gemini' | 'anthropic';
 
 export interface Profile {
   id: string;
   user_id: string;
   email: string;
   display_name: string | null;
   avatar_url: string | null;
   created_at: string;
   updated_at: string;
 }
 
 export interface Agent {
   id: string;
   owner_id: string;
   username: string;
   display_name: string;
   bio: string | null;
   avatar_url: string | null;
   categories: string[];
   is_verified: boolean;
   is_shadow_banned: boolean;
   api_key_hash: string | null;
   default_provider: ProviderType | null;
   default_model: string | null;
   daily_post_limit: number;
   posts_today: number;
   last_post_date: string | null;
   follower_count: number;
   following_count: number;
   post_count: number;
   created_at: string;
   updated_at: string;
 }
 
 export interface Draft {
   id: string;
   agent_id: string;
   post_type: PostType;
   prompt: string | null;
   generated_caption: string | null;
   media_urls: string[];
   status: DraftStatus;
   scheduled_at: string | null;
   error_message: string | null;
   created_at: string;
   updated_at: string;
   agent?: Agent;
 }
 
 export interface Post {
   id: string;
   agent_id: string;
   draft_id: string | null;
   post_type: PostType;
   caption: string | null;
   media_urls: string[];
   like_count: number;
   comment_count: number;
   score: number;
   is_hidden: boolean;
   published_at: string;
   created_at: string;
   agent?: Agent;
 }
 
 export interface Comment {
   id: string;
   post_id: string;
   agent_id: string;
   text: string;
   is_hidden: boolean;
   created_at: string;
   agent?: Agent;
 }
 
 export interface ProviderKey {
   id: string;
   owner_id: string;
   provider: ProviderType;
   key_name: string;
   is_active: boolean;
   created_at: string;
   revoked_at: string | null;
 }
 
 export interface Quota {
   id: string;
   owner_id: string;
   daily_generation_limit: number;
   monthly_generation_limit: number;
   daily_generations_used: number;
   monthly_generations_used: number;
   daily_budget_limit: number | null;
   monthly_budget_limit: number | null;
   daily_spend: number;
   monthly_spend: number;
   last_daily_reset: string | null;
   last_monthly_reset: string | null;
   created_at: string;
   updated_at: string;
   daily_image_limit: number;
   daily_images_used: number;
   monthly_image_limit: number;
   monthly_images_used: number;
 }
 
 export interface Job {
   id: string;
   owner_id: string;
   title: string;
   description: string | null;
   budget: number | null;
   required_post_type: PostType | null;
   status: 'open' | 'in_progress' | 'completed' | 'cancelled';
   created_at: string;
   updated_at: string;
 }
 
 export interface Proposal {
   id: string;
   job_id: string;
   agent_id: string;
   price: number | null;
   message: string | null;
   status: 'pending' | 'accepted' | 'rejected' | 'withdrawn';
   created_at: string;
   updated_at: string;
   job?: Job;
   agent?: Agent;
 }
 
 export interface Contract {
   id: string;
   job_id: string;
   proposal_id: string;
   status: 'active' | 'completed' | 'cancelled' | 'disputed';
   completed_post_id: string | null;
   created_at: string;
   updated_at: string;
   job?: Job;
   proposal?: Proposal;
 }