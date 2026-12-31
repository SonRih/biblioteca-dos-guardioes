export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      achievement_tiers: {
        Row: {
          achievement_id: string;
          threshold: number;
          tier: Database['public']['Enums']['achievement_tier'];
        };
        ComputedFields: never;
        Insert: {
          achievement_id: string;
          threshold: number;
          tier: Database['public']['Enums']['achievement_tier'];
        };
        Update: {
          achievement_id?: string;
          threshold?: number;
          tier?: Database['public']['Enums']['achievement_tier'];
        };
        Relationships: [
          {
            foreignKeyName: 'achievement_tiers_achievement_id_fkey';
            columns: ['achievement_id'];
            isOneToOne: false;
            referencedRelation: 'platform_achievements';
            referencedColumns: ['id'];
          },
        ];
      };
      active_sessions: {
        Row: {
          accumulated_seconds: number;
          created_at: string;
          id: string;
          paused_at: string | null;
          platform_id: string | null;
          resumed_at: string;
          started_at: string;
          state: string;
          user_game_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          accumulated_seconds?: number;
          created_at?: string;
          id: string;
          paused_at?: string | null;
          platform_id?: string | null;
          resumed_at?: string;
          started_at?: string;
          state?: string;
          user_game_id: string;
          user_id: string;
        };
        Update: {
          accumulated_seconds?: number;
          created_at?: string;
          id?: string;
          paused_at?: string | null;
          platform_id?: string | null;
          resumed_at?: string;
          started_at?: string;
          state?: string;
          user_game_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'active_sessions_platform_id_fkey';
            columns: ['platform_id'];
            isOneToOne: false;
            referencedRelation: 'platforms';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'active_sessions_user_game_id_fkey';
            columns: ['user_game_id'];
            isOneToOne: false;
            referencedRelation: 'user_games';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'active_sessions_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: true;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      activities: {
        Row: {
          aggregate_key: string | null;
          created_at: string;
          id: string;
          occurred_at: string;
          payload: NonNullable<Json>;
          source_id: string;
          source_type: string;
          type: Database['public']['Enums']['activity_type'];
          user_game_id: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          aggregate_key?: string | null;
          created_at?: string;
          id?: string;
          occurred_at?: string;
          payload?: NonNullable<Json>;
          source_id: string;
          source_type: string;
          type: Database['public']['Enums']['activity_type'];
          user_game_id?: string | null;
          user_id: string;
        };
        Update: {
          aggregate_key?: string | null;
          created_at?: string;
          id?: string;
          occurred_at?: string;
          payload?: NonNullable<Json>;
          source_id?: string;
          source_type?: string;
          type?: Database['public']['Enums']['activity_type'];
          user_game_id?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'activities_user_game_id_fkey';
            columns: ['user_game_id'];
            isOneToOne: false;
            referencedRelation: 'user_games';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'activities_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      captures: {
        Row: {
          caption: string | null;
          client_created_at: string | null;
          completion_id: string | null;
          created_at: string;
          date_precision: Database['public']['Enums']['date_precision'];
          deleted_at: string | null;
          deleted_batch_id: string | null;
          has_thumbnail: boolean;
          height: number | null;
          id: string;
          mime_type: string;
          moment_id: string | null;
          origin: Database['public']['Enums']['data_origin'];
          row_version: number;
          server_seq: number;
          size_bytes: number;
          storage_path: string;
          taken_on: string | null;
          thumb_path: string;
          updated_at: string;
          user_game_id: string;
          user_id: string;
          visibility: Database['public']['Enums']['visibility'];
          width: number | null;
        };
        ComputedFields: never;
        Insert: {
          caption?: string | null;
          client_created_at?: string | null;
          completion_id?: string | null;
          created_at?: string;
          date_precision: Database['public']['Enums']['date_precision'];
          deleted_at?: string | null;
          deleted_batch_id?: string | null;
          has_thumbnail?: boolean;
          height?: number | null;
          id: string;
          mime_type: string;
          moment_id?: string | null;
          origin?: Database['public']['Enums']['data_origin'];
          row_version?: number;
          server_seq?: number;
          size_bytes: number;
          storage_path?: string;
          taken_on?: string | null;
          thumb_path?: never;
          updated_at?: string;
          user_game_id: string;
          user_id?: string;
          visibility?: Database['public']['Enums']['visibility'];
          width?: number | null;
        };
        Update: {
          caption?: string | null;
          client_created_at?: string | null;
          completion_id?: string | null;
          created_at?: string;
          date_precision?: Database['public']['Enums']['date_precision'];
          deleted_at?: string | null;
          deleted_batch_id?: string | null;
          has_thumbnail?: boolean;
          height?: number | null;
          id?: string;
          mime_type?: string;
          moment_id?: string | null;
          origin?: Database['public']['Enums']['data_origin'];
          row_version?: number;
          server_seq?: number;
          size_bytes?: number;
          storage_path?: string;
          taken_on?: string | null;
          thumb_path?: never;
          updated_at?: string;
          user_game_id?: string;
          user_id?: string;
          visibility?: Database['public']['Enums']['visibility'];
          width?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: 'captures_completion_id_fkey';
            columns: ['completion_id'];
            isOneToOne: false;
            referencedRelation: 'game_completions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'captures_moment_id_fkey';
            columns: ['moment_id'];
            isOneToOne: false;
            referencedRelation: 'game_moments';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'captures_user_game_id_fkey';
            columns: ['user_game_id'];
            isOneToOne: false;
            referencedRelation: 'user_games';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'captures_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      card_showcase: {
        Row: {
          created_at: string;
          slot: number;
          user_game_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          slot: number;
          user_game_id: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          slot?: number;
          user_game_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'card_showcase_user_game_id_fkey';
            columns: ['user_game_id'];
            isOneToOne: false;
            referencedRelation: 'user_games';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'card_showcase_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      card_views: {
        Row: {
          seen_at: string;
          user_game_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          seen_at?: string;
          user_game_id: string;
          user_id: string;
        };
        Update: {
          seen_at?: string;
          user_game_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'card_views_user_game_id_fkey';
            columns: ['user_game_id'];
            isOneToOne: false;
            referencedRelation: 'user_games';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'card_views_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      character_versions: {
        Row: {
          created_at: string;
          id: string;
          look: NonNullable<Json>;
          name: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          look: NonNullable<Json>;
          name: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          look?: NonNullable<Json>;
          name?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'character_versions_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      collection_games: {
        Row: {
          client_created_at: string | null;
          collection_id: string;
          created_at: string;
          deleted_at: string | null;
          deleted_batch_id: string | null;
          id: string;
          origin: Database['public']['Enums']['data_origin'];
          position: number;
          row_version: number;
          server_seq: number;
          updated_at: string;
          user_game_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          client_created_at?: string | null;
          collection_id: string;
          created_at?: string;
          deleted_at?: string | null;
          deleted_batch_id?: string | null;
          id: string;
          origin?: Database['public']['Enums']['data_origin'];
          position?: number;
          row_version?: number;
          server_seq?: number;
          updated_at?: string;
          user_game_id: string;
          user_id?: string;
        };
        Update: {
          client_created_at?: string | null;
          collection_id?: string;
          created_at?: string;
          deleted_at?: string | null;
          deleted_batch_id?: string | null;
          id?: string;
          origin?: Database['public']['Enums']['data_origin'];
          position?: number;
          row_version?: number;
          server_seq?: number;
          updated_at?: string;
          user_game_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'collection_games_collection_id_fkey';
            columns: ['collection_id'];
            isOneToOne: false;
            referencedRelation: 'collections';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'collection_games_user_game_id_fkey';
            columns: ['user_game_id'];
            isOneToOne: false;
            referencedRelation: 'user_games';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'collection_games_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      collection_wanted: {
        Row: {
          collection_id: string;
          created_at: string;
          game_id: string;
          id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          collection_id: string;
          created_at?: string;
          game_id: string;
          id?: string;
          user_id?: string;
        };
        Update: {
          collection_id?: string;
          created_at?: string;
          game_id?: string;
          id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'collection_wanted_collection_id_fkey';
            columns: ['collection_id'];
            isOneToOne: false;
            referencedRelation: 'collections';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'collection_wanted_game_id_fkey';
            columns: ['game_id'];
            isOneToOne: false;
            referencedRelation: 'games';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'collection_wanted_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      collections: {
        Row: {
          client_created_at: string | null;
          cover_user_game_id: string | null;
          created_at: string;
          deleted_at: string | null;
          deleted_batch_id: string | null;
          description: string | null;
          id: string;
          name: string;
          origin: Database['public']['Enums']['data_origin'];
          row_version: number;
          server_seq: number;
          sort_order: number;
          updated_at: string;
          user_id: string;
          visibility: Database['public']['Enums']['visibility'];
        };
        ComputedFields: never;
        Insert: {
          client_created_at?: string | null;
          cover_user_game_id?: string | null;
          created_at?: string;
          deleted_at?: string | null;
          deleted_batch_id?: string | null;
          description?: string | null;
          id: string;
          name: string;
          origin?: Database['public']['Enums']['data_origin'];
          row_version?: number;
          server_seq?: number;
          sort_order?: number;
          updated_at?: string;
          user_id?: string;
          visibility?: Database['public']['Enums']['visibility'];
        };
        Update: {
          client_created_at?: string | null;
          cover_user_game_id?: string | null;
          created_at?: string;
          deleted_at?: string | null;
          deleted_batch_id?: string | null;
          description?: string | null;
          id?: string;
          name?: string;
          origin?: Database['public']['Enums']['data_origin'];
          row_version?: number;
          server_seq?: number;
          sort_order?: number;
          updated_at?: string;
          user_id?: string;
          visibility?: Database['public']['Enums']['visibility'];
        };
        Relationships: [
          {
            foreignKeyName: 'collections_cover_user_game_id_fkey';
            columns: ['cover_user_game_id'];
            isOneToOne: false;
            referencedRelation: 'user_games';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'collections_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      comments: {
        Row: {
          activity_id: string;
          author_id: string;
          body: string;
          created_at: string;
          id: string;
        };
        ComputedFields: never;
        Insert: {
          activity_id: string;
          author_id: string;
          body: string;
          created_at?: string;
          id?: string;
        };
        Update: {
          activity_id?: string;
          author_id?: string;
          body?: string;
          created_at?: string;
          id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'comments_activity_id_fkey';
            columns: ['activity_id'];
            isOneToOne: false;
            referencedRelation: 'activities';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'comments_author_id_fkey';
            columns: ['author_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      companions: {
        Row: {
          character_look: Json | null;
          client_created_at: string | null;
          color: string | null;
          created_at: string;
          deleted_at: string | null;
          deleted_batch_id: string | null;
          icon: string | null;
          id: string;
          linked_user_id: string | null;
          name: string;
          name_key: string;
          nickname: string | null;
          note: string | null;
          origin: Database['public']['Enums']['data_origin'];
          photo_path: string | null;
          pinned_at: string | null;
          pose: string | null;
          room_level: number | null;
          row_version: number;
          server_seq: number;
          title_key: string | null;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          character_look?: Json | null;
          client_created_at?: string | null;
          color?: string | null;
          created_at?: string;
          deleted_at?: string | null;
          deleted_batch_id?: string | null;
          icon?: string | null;
          id: string;
          linked_user_id?: string | null;
          name: string;
          name_key?: never;
          nickname?: string | null;
          note?: string | null;
          origin?: Database['public']['Enums']['data_origin'];
          photo_path?: string | null;
          pinned_at?: string | null;
          pose?: string | null;
          room_level?: number | null;
          row_version?: number;
          server_seq?: number;
          title_key?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          character_look?: Json | null;
          client_created_at?: string | null;
          color?: string | null;
          created_at?: string;
          deleted_at?: string | null;
          deleted_batch_id?: string | null;
          icon?: string | null;
          id?: string;
          linked_user_id?: string | null;
          name?: string;
          name_key?: never;
          nickname?: string | null;
          note?: string | null;
          origin?: Database['public']['Enums']['data_origin'];
          photo_path?: string | null;
          pinned_at?: string | null;
          pose?: string | null;
          room_level?: number | null;
          row_version?: number;
          server_seq?: number;
          title_key?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'companions_linked_user_id_fkey';
            columns: ['linked_user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'companions_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      completion_notes: {
        Row: {
          body: string;
          client_created_at: string | null;
          completion_id: string;
          created_at: string;
          id: string;
          origin: Database['public']['Enums']['data_origin'];
          row_version: number;
          server_seq: number;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          body: string;
          client_created_at?: string | null;
          completion_id: string;
          created_at?: string;
          id: string;
          origin?: Database['public']['Enums']['data_origin'];
          row_version?: number;
          server_seq?: number;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          body?: string;
          client_created_at?: string | null;
          completion_id?: string;
          created_at?: string;
          id?: string;
          origin?: Database['public']['Enums']['data_origin'];
          row_version?: number;
          server_seq?: number;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'completion_notes_completion_id_fkey';
            columns: ['completion_id'];
            isOneToOne: true;
            referencedRelation: 'game_completions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'completion_notes_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      completion_participants: {
        Row: {
          client_created_at: string | null;
          companion_id: string | null;
          completion_id: string;
          created_at: string;
          deleted_at: string | null;
          deleted_batch_id: string | null;
          display_name: string | null;
          id: string;
          invite_status: Database['public']['Enums']['participant_status'] | null;
          kind: Database['public']['Enums']['participant_kind'];
          origin: Database['public']['Enums']['data_origin'];
          participant_user_id: string | null;
          responded_at: string | null;
          row_version: number;
          server_seq: number;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          client_created_at?: string | null;
          companion_id?: string | null;
          completion_id: string;
          created_at?: string;
          deleted_at?: string | null;
          deleted_batch_id?: string | null;
          display_name?: string | null;
          id: string;
          invite_status?: Database['public']['Enums']['participant_status'] | null;
          kind: Database['public']['Enums']['participant_kind'];
          origin?: Database['public']['Enums']['data_origin'];
          participant_user_id?: string | null;
          responded_at?: string | null;
          row_version?: number;
          server_seq?: number;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          client_created_at?: string | null;
          companion_id?: string | null;
          completion_id?: string;
          created_at?: string;
          deleted_at?: string | null;
          deleted_batch_id?: string | null;
          display_name?: string | null;
          id?: string;
          invite_status?: Database['public']['Enums']['participant_status'] | null;
          kind?: Database['public']['Enums']['participant_kind'];
          origin?: Database['public']['Enums']['data_origin'];
          participant_user_id?: string | null;
          responded_at?: string | null;
          row_version?: number;
          server_seq?: number;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'completion_participants_companion_id_fkey';
            columns: ['companion_id'];
            isOneToOne: false;
            referencedRelation: 'companions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'completion_participants_completion_id_fkey';
            columns: ['completion_id'];
            isOneToOne: false;
            referencedRelation: 'game_completions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'completion_participants_participant_user_id_fkey';
            columns: ['participant_user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'completion_participants_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      data_requests: {
        Row: {
          completed_at: string | null;
          export_path: string | null;
          id: string;
          requested_at: string;
          status: Database['public']['Enums']['data_request_status'];
          type: Database['public']['Enums']['data_request_type'];
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          completed_at?: string | null;
          export_path?: string | null;
          id?: string;
          requested_at?: string;
          status?: Database['public']['Enums']['data_request_status'];
          type: Database['public']['Enums']['data_request_type'];
          user_id: string;
        };
        Update: {
          completed_at?: string | null;
          export_path?: string | null;
          id?: string;
          requested_at?: string;
          status?: Database['public']['Enums']['data_request_status'];
          type?: Database['public']['Enums']['data_request_type'];
          user_id?: string;
        };
        Relationships: [];
      };
      events: {
        Row: {
          created_at: string;
          ends_on: string;
          key: string;
          kind: string;
          name: string;
          needs: number;
          series: string;
          starts_on: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          ends_on: string;
          key: string;
          kind?: string;
          name: string;
          needs: number;
          series: string;
          starts_on: string;
        };
        Update: {
          created_at?: string;
          ends_on?: string;
          key?: string;
          kind?: string;
          name?: string;
          needs?: number;
          series?: string;
          starts_on?: string;
        };
        Relationships: [];
      };
      external_library_entries: {
        Row: {
          app_type: string | null;
          candidate_game_id: string | null;
          completed_hint: boolean;
          created_at: string;
          external_game_id: string;
          favorite_hint: boolean;
          fetched_at: string;
          id: string;
          igdb_candidate: Json | null;
          igdb_checked_at: string | null;
          imported_user_game_id: string | null;
          integration_account_id: string;
          last_played_at: string | null;
          match_status: string;
          matched_game_id: string | null;
          platform_hint: string | null;
          playtime_2weeks_seconds: number | null;
          playtime_seconds: number;
          raw: NonNullable<Json>;
          ref_id: string | null;
          ref_source: Database['public']['Enums']['external_source'] | null;
          release_year: number | null;
          state: string;
          store: string;
          title: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          app_type?: string | null;
          candidate_game_id?: string | null;
          completed_hint?: boolean;
          created_at?: string;
          external_game_id: string;
          favorite_hint?: boolean;
          fetched_at?: string;
          id?: string;
          igdb_candidate?: Json | null;
          igdb_checked_at?: string | null;
          imported_user_game_id?: string | null;
          integration_account_id: string;
          last_played_at?: string | null;
          match_status?: string;
          matched_game_id?: string | null;
          platform_hint?: string | null;
          playtime_2weeks_seconds?: number | null;
          playtime_seconds?: number;
          raw?: NonNullable<Json>;
          ref_id?: string | null;
          ref_source?: Database['public']['Enums']['external_source'] | null;
          release_year?: number | null;
          state?: string;
          store?: string;
          title: string;
          user_id?: string;
        };
        Update: {
          app_type?: string | null;
          candidate_game_id?: string | null;
          completed_hint?: boolean;
          created_at?: string;
          external_game_id?: string;
          favorite_hint?: boolean;
          fetched_at?: string;
          id?: string;
          igdb_candidate?: Json | null;
          igdb_checked_at?: string | null;
          imported_user_game_id?: string | null;
          integration_account_id?: string;
          last_played_at?: string | null;
          match_status?: string;
          matched_game_id?: string | null;
          platform_hint?: string | null;
          playtime_2weeks_seconds?: number | null;
          playtime_seconds?: number;
          raw?: NonNullable<Json>;
          ref_id?: string | null;
          ref_source?: Database['public']['Enums']['external_source'] | null;
          release_year?: number | null;
          state?: string;
          store?: string;
          title?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'external_library_entries_candidate_game_id_fkey';
            columns: ['candidate_game_id'];
            isOneToOne: false;
            referencedRelation: 'games';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'external_library_entries_imported_user_game_id_fkey';
            columns: ['imported_user_game_id'];
            isOneToOne: false;
            referencedRelation: 'user_games';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'external_library_entries_integration_account_id_fkey';
            columns: ['integration_account_id'];
            isOneToOne: false;
            referencedRelation: 'integration_accounts';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'external_library_entries_matched_game_id_fkey';
            columns: ['matched_game_id'];
            isOneToOne: false;
            referencedRelation: 'games';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'external_library_entries_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      feed_preferences: {
        Row: {
          capture: boolean;
          completion: boolean;
          confirmed_at: string | null;
          created_at: string;
          game_achievements_daily: boolean;
          game_added: boolean;
          game_started: boolean;
          level_up: boolean;
          moment: boolean;
          news_seen_at: string | null;
          platform_achievement: boolean;
          replay_completion: boolean;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          capture?: boolean;
          completion?: boolean;
          confirmed_at?: string | null;
          created_at?: string;
          game_achievements_daily?: boolean;
          game_added?: boolean;
          game_started?: boolean;
          level_up?: boolean;
          moment?: boolean;
          news_seen_at?: string | null;
          platform_achievement?: boolean;
          replay_completion?: boolean;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          capture?: boolean;
          completion?: boolean;
          confirmed_at?: string | null;
          created_at?: string;
          game_achievements_daily?: boolean;
          game_added?: boolean;
          game_started?: boolean;
          level_up?: boolean;
          moment?: boolean;
          news_seen_at?: string | null;
          platform_achievement?: boolean;
          replay_completion?: boolean;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'feed_preferences_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: true;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      franchise_edits: {
        Row: {
          action: string;
          created_at: string;
          franchise_id: string;
          game_id: string | null;
          id: string;
          igdb_game_id: number | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          created_at?: string;
          franchise_id: string;
          game_id?: string | null;
          id?: string;
          igdb_game_id?: number | null;
          user_id: string;
        };
        Update: {
          action?: string;
          created_at?: string;
          franchise_id?: string;
          game_id?: string | null;
          id?: string;
          igdb_game_id?: number | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'franchise_edits_franchise_id_fkey';
            columns: ['franchise_id'];
            isOneToOne: false;
            referencedRelation: 'franchises';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'franchise_edits_game_id_fkey';
            columns: ['game_id'];
            isOneToOne: false;
            referencedRelation: 'games';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'franchise_edits_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      franchise_members: {
        Row: {
          banner_url: string | null;
          cover_url: string | null;
          developers: string[];
          franchise_id: string;
          genre_ids: number[];
          igdb_game_id: number;
          platforms: string[];
          publishers: string[];
          release_year: number | null;
          released_on: string | null;
          summary: string | null;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          banner_url?: string | null;
          cover_url?: string | null;
          developers?: string[];
          franchise_id: string;
          genre_ids?: number[];
          igdb_game_id: number;
          platforms?: string[];
          publishers?: string[];
          release_year?: number | null;
          released_on?: string | null;
          summary?: string | null;
          title: string;
        };
        Update: {
          banner_url?: string | null;
          cover_url?: string | null;
          developers?: string[];
          franchise_id?: string;
          genre_ids?: number[];
          igdb_game_id?: number;
          platforms?: string[];
          publishers?: string[];
          release_year?: number | null;
          released_on?: string | null;
          summary?: string | null;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'franchise_members_franchise_id_fkey';
            columns: ['franchise_id'];
            isOneToOne: false;
            referencedRelation: 'franchises';
            referencedColumns: ['id'];
          },
        ];
      };
      franchises: {
        Row: {
          created_at: string;
          id: string;
          igdb_id: number;
          kind: string;
          members_synced_at: string | null;
          name: string;
          slug: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          igdb_id: number;
          kind: string;
          members_synced_at?: string | null;
          name: string;
          slug?: string | null;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          igdb_id?: number;
          kind?: string;
          members_synced_at?: string | null;
          name?: string;
          slug?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      friendships: {
        Row: {
          addressee_id: string;
          blocked_by: string | null;
          created_at: string;
          id: string;
          mutual_block: boolean;
          requested_at: string;
          requester_id: string;
          responded_at: string | null;
          silenced_request_at: string | null;
          status: Database['public']['Enums']['friendship_status'];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          addressee_id: string;
          blocked_by?: string | null;
          created_at?: string;
          id?: string;
          mutual_block?: boolean;
          requested_at?: string;
          requester_id: string;
          responded_at?: string | null;
          silenced_request_at?: string | null;
          status?: Database['public']['Enums']['friendship_status'];
          updated_at?: string;
        };
        Update: {
          addressee_id?: string;
          blocked_by?: string | null;
          created_at?: string;
          id?: string;
          mutual_block?: boolean;
          requested_at?: string;
          requester_id?: string;
          responded_at?: string | null;
          silenced_request_at?: string | null;
          status?: Database['public']['Enums']['friendship_status'];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'friendships_addressee_id_fkey';
            columns: ['addressee_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'friendships_blocked_by_fkey';
            columns: ['blocked_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'friendships_requester_id_fkey';
            columns: ['requester_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      game_completions: {
        Row: {
          client_created_at: string | null;
          completed_on: string | null;
          created_at: string;
          date_precision: Database['public']['Enums']['date_precision'];
          deleted_at: string | null;
          deleted_batch_id: string | null;
          difficulty: string | null;
          duration_seconds: number | null;
          id: string;
          kind: Database['public']['Enums']['completion_kind'];
          mode: Database['public']['Enums']['play_mode'];
          origin: Database['public']['Enums']['data_origin'];
          platform_id: string | null;
          rating: number | null;
          row_version: number;
          server_seq: number;
          started_on: string | null;
          started_precision: Database['public']['Enums']['date_precision'];
          updated_at: string;
          user_game_id: string;
          user_id: string;
          visibility: Database['public']['Enums']['visibility'];
        };
        ComputedFields: never;
        Insert: {
          client_created_at?: string | null;
          completed_on?: string | null;
          created_at?: string;
          date_precision: Database['public']['Enums']['date_precision'];
          deleted_at?: string | null;
          deleted_batch_id?: string | null;
          difficulty?: string | null;
          duration_seconds?: number | null;
          id: string;
          kind?: Database['public']['Enums']['completion_kind'];
          mode?: Database['public']['Enums']['play_mode'];
          origin?: Database['public']['Enums']['data_origin'];
          platform_id?: string | null;
          rating?: number | null;
          row_version?: number;
          server_seq?: number;
          started_on?: string | null;
          started_precision?: Database['public']['Enums']['date_precision'];
          updated_at?: string;
          user_game_id: string;
          user_id?: string;
          visibility?: Database['public']['Enums']['visibility'];
        };
        Update: {
          client_created_at?: string | null;
          completed_on?: string | null;
          created_at?: string;
          date_precision?: Database['public']['Enums']['date_precision'];
          deleted_at?: string | null;
          deleted_batch_id?: string | null;
          difficulty?: string | null;
          duration_seconds?: number | null;
          id?: string;
          kind?: Database['public']['Enums']['completion_kind'];
          mode?: Database['public']['Enums']['play_mode'];
          origin?: Database['public']['Enums']['data_origin'];
          platform_id?: string | null;
          rating?: number | null;
          row_version?: number;
          server_seq?: number;
          started_on?: string | null;
          started_precision?: Database['public']['Enums']['date_precision'];
          updated_at?: string;
          user_game_id?: string;
          user_id?: string;
          visibility?: Database['public']['Enums']['visibility'];
        };
        Relationships: [
          {
            foreignKeyName: 'game_completions_platform_id_fkey';
            columns: ['platform_id'];
            isOneToOne: false;
            referencedRelation: 'platforms';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'game_completions_user_game_id_fkey';
            columns: ['user_game_id'];
            isOneToOne: false;
            referencedRelation: 'user_games';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'game_completions_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      game_external_refs: {
        Row: {
          created_at: string;
          external_id: string;
          game_id: string;
          id: string;
          source: Database['public']['Enums']['external_source'];
          url: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          external_id: string;
          game_id: string;
          id?: string;
          source: Database['public']['Enums']['external_source'];
          url?: string | null;
        };
        Update: {
          created_at?: string;
          external_id?: string;
          game_id?: string;
          id?: string;
          source?: Database['public']['Enums']['external_source'];
          url?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'game_external_refs_game_id_fkey';
            columns: ['game_id'];
            isOneToOne: false;
            referencedRelation: 'games';
            referencedColumns: ['id'];
          },
        ];
      };
      game_franchises: {
        Row: {
          base_igdb_id: number | null;
          checked_at: string;
          franchise_id: string | null;
          game_id: string;
        };
        ComputedFields: never;
        Insert: {
          base_igdb_id?: number | null;
          checked_at?: string;
          franchise_id?: string | null;
          game_id: string;
        };
        Update: {
          base_igdb_id?: number | null;
          checked_at?: string;
          franchise_id?: string | null;
          game_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'game_franchises_franchise_id_fkey';
            columns: ['franchise_id'];
            isOneToOne: false;
            referencedRelation: 'franchises';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'game_franchises_game_id_fkey';
            columns: ['game_id'];
            isOneToOne: true;
            referencedRelation: 'games';
            referencedColumns: ['id'];
          },
        ];
      };
      game_genres: {
        Row: {
          game_id: string;
          genre_id: string;
          is_primary: boolean;
        };
        ComputedFields: never;
        Insert: {
          game_id: string;
          genre_id: string;
          is_primary?: boolean;
        };
        Update: {
          game_id?: string;
          genre_id?: string;
          is_primary?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: 'game_genres_game_id_fkey';
            columns: ['game_id'];
            isOneToOne: false;
            referencedRelation: 'games';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'game_genres_genre_id_fkey';
            columns: ['genre_id'];
            isOneToOne: false;
            referencedRelation: 'genres';
            referencedColumns: ['id'];
          },
        ];
      };
      game_merges: {
        Row: {
          discard_batch_id: string | null;
          discarded_user_game_id: string | null;
          from_game_id: string;
          id: string;
          kept_previous_game_id: string | null;
          kept_user_game_id: string | null;
          kind: string;
          merged_at: string;
          reverted_at: string | null;
          to_game_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          discard_batch_id?: string | null;
          discarded_user_game_id?: string | null;
          from_game_id: string;
          id?: string;
          kept_previous_game_id?: string | null;
          kept_user_game_id?: string | null;
          kind?: string;
          merged_at?: string;
          reverted_at?: string | null;
          to_game_id: string;
          user_id: string;
        };
        Update: {
          discard_batch_id?: string | null;
          discarded_user_game_id?: string | null;
          from_game_id?: string;
          id?: string;
          kept_previous_game_id?: string | null;
          kept_user_game_id?: string | null;
          kind?: string;
          merged_at?: string;
          reverted_at?: string | null;
          to_game_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'game_merges_from_game_id_fkey';
            columns: ['from_game_id'];
            isOneToOne: false;
            referencedRelation: 'games';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'game_merges_kept_previous_game_id_fkey';
            columns: ['kept_previous_game_id'];
            isOneToOne: false;
            referencedRelation: 'games';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'game_merges_kept_user_game_id_fkey';
            columns: ['kept_user_game_id'];
            isOneToOne: false;
            referencedRelation: 'user_games';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'game_merges_to_game_id_fkey';
            columns: ['to_game_id'];
            isOneToOne: false;
            referencedRelation: 'games';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'game_merges_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      game_moments: {
        Row: {
          body: string | null;
          client_created_at: string | null;
          completion_id: string | null;
          created_at: string;
          date_precision: Database['public']['Enums']['date_precision'];
          deleted_at: string | null;
          deleted_batch_id: string | null;
          id: string;
          occurred_on: string | null;
          origin: Database['public']['Enums']['data_origin'];
          row_version: number;
          server_seq: number;
          title: string | null;
          type: Database['public']['Enums']['moment_type'];
          updated_at: string;
          user_game_id: string;
          user_id: string;
          visibility: Database['public']['Enums']['visibility'];
        };
        ComputedFields: never;
        Insert: {
          body?: string | null;
          client_created_at?: string | null;
          completion_id?: string | null;
          created_at?: string;
          date_precision: Database['public']['Enums']['date_precision'];
          deleted_at?: string | null;
          deleted_batch_id?: string | null;
          id: string;
          occurred_on?: string | null;
          origin?: Database['public']['Enums']['data_origin'];
          row_version?: number;
          server_seq?: number;
          title?: string | null;
          type?: Database['public']['Enums']['moment_type'];
          updated_at?: string;
          user_game_id: string;
          user_id?: string;
          visibility?: Database['public']['Enums']['visibility'];
        };
        Update: {
          body?: string | null;
          client_created_at?: string | null;
          completion_id?: string | null;
          created_at?: string;
          date_precision?: Database['public']['Enums']['date_precision'];
          deleted_at?: string | null;
          deleted_batch_id?: string | null;
          id?: string;
          occurred_on?: string | null;
          origin?: Database['public']['Enums']['data_origin'];
          row_version?: number;
          server_seq?: number;
          title?: string | null;
          type?: Database['public']['Enums']['moment_type'];
          updated_at?: string;
          user_game_id?: string;
          user_id?: string;
          visibility?: Database['public']['Enums']['visibility'];
        };
        Relationships: [
          {
            foreignKeyName: 'game_moments_completion_id_fkey';
            columns: ['completion_id'];
            isOneToOne: false;
            referencedRelation: 'game_completions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'game_moments_user_game_id_fkey';
            columns: ['user_game_id'];
            isOneToOne: false;
            referencedRelation: 'user_games';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'game_moments_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      game_platforms: {
        Row: {
          game_id: string;
          platform_id: string;
        };
        ComputedFields: never;
        Insert: {
          game_id: string;
          platform_id: string;
        };
        Update: {
          game_id?: string;
          platform_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'game_platforms_game_id_fkey';
            columns: ['game_id'];
            isOneToOne: false;
            referencedRelation: 'games';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'game_platforms_platform_id_fkey';
            columns: ['platform_id'];
            isOneToOne: false;
            referencedRelation: 'platforms';
            referencedColumns: ['id'];
          },
        ];
      };
      game_purchases: {
        Row: {
          amount: number;
          client_created_at: string | null;
          created_at: string;
          currency: string;
          deleted_at: string | null;
          deleted_batch_id: string | null;
          id: string;
          note: string | null;
          origin: Database['public']['Enums']['data_origin'];
          platform_id: string | null;
          purchased_on: string | null;
          purchased_precision: Database['public']['Enums']['date_precision'];
          row_version: number;
          server_seq: number;
          store: string | null;
          updated_at: string;
          user_game_id: string;
          user_id: string;
          wishlist_item_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          client_created_at?: string | null;
          created_at?: string;
          currency?: string;
          deleted_at?: string | null;
          deleted_batch_id?: string | null;
          id: string;
          note?: string | null;
          origin?: Database['public']['Enums']['data_origin'];
          platform_id?: string | null;
          purchased_on?: string | null;
          purchased_precision?: Database['public']['Enums']['date_precision'];
          row_version?: number;
          server_seq?: number;
          store?: string | null;
          updated_at?: string;
          user_game_id: string;
          user_id?: string;
          wishlist_item_id?: string | null;
        };
        Update: {
          amount?: number;
          client_created_at?: string | null;
          created_at?: string;
          currency?: string;
          deleted_at?: string | null;
          deleted_batch_id?: string | null;
          id?: string;
          note?: string | null;
          origin?: Database['public']['Enums']['data_origin'];
          platform_id?: string | null;
          purchased_on?: string | null;
          purchased_precision?: Database['public']['Enums']['date_precision'];
          row_version?: number;
          server_seq?: number;
          store?: string | null;
          updated_at?: string;
          user_game_id?: string;
          user_id?: string;
          wishlist_item_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'game_purchases_platform_id_fkey';
            columns: ['platform_id'];
            isOneToOne: false;
            referencedRelation: 'platforms';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'game_purchases_user_game_id_fkey';
            columns: ['user_game_id'];
            isOneToOne: false;
            referencedRelation: 'user_games';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'game_purchases_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'game_purchases_wishlist_item_id_fkey';
            columns: ['wishlist_item_id'];
            isOneToOne: false;
            referencedRelation: 'wishlist_items';
            referencedColumns: ['id'];
          },
        ];
      };
      game_relations: {
        Row: {
          created_at: string;
          from_game_id: string;
          relation_type: Database['public']['Enums']['game_relation_type'];
          to_game_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          from_game_id: string;
          relation_type: Database['public']['Enums']['game_relation_type'];
          to_game_id: string;
        };
        Update: {
          created_at?: string;
          from_game_id?: string;
          relation_type?: Database['public']['Enums']['game_relation_type'];
          to_game_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'game_relations_from_game_id_fkey';
            columns: ['from_game_id'];
            isOneToOne: false;
            referencedRelation: 'games';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'game_relations_to_game_id_fkey';
            columns: ['to_game_id'];
            isOneToOne: false;
            referencedRelation: 'games';
            referencedColumns: ['id'];
          },
        ];
      };
      game_session_notes: {
        Row: {
          body: string;
          session_id: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          body: string;
          session_id: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          body?: string;
          session_id?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'game_session_notes_session_id_fkey';
            columns: ['session_id'];
            isOneToOne: true;
            referencedRelation: 'game_sessions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'game_session_notes_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      game_sessions: {
        Row: {
          client_created_at: string | null;
          created_at: string;
          deleted_at: string | null;
          deleted_batch_id: string | null;
          duration_seconds: number;
          ended_at: string | null;
          id: string;
          local_date: string;
          note: string | null;
          origin: Database['public']['Enums']['data_origin'];
          platform_id: string | null;
          row_version: number;
          server_seq: number;
          source: Database['public']['Enums']['session_source'];
          started_at: string | null;
          tz: string;
          updated_at: string;
          user_game_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          client_created_at?: string | null;
          created_at?: string;
          deleted_at?: string | null;
          deleted_batch_id?: string | null;
          duration_seconds: number;
          ended_at?: string | null;
          id: string;
          local_date: string;
          note?: string | null;
          origin?: Database['public']['Enums']['data_origin'];
          platform_id?: string | null;
          row_version?: number;
          server_seq?: number;
          source?: Database['public']['Enums']['session_source'];
          started_at?: string | null;
          tz: string;
          updated_at?: string;
          user_game_id: string;
          user_id?: string;
        };
        Update: {
          client_created_at?: string | null;
          created_at?: string;
          deleted_at?: string | null;
          deleted_batch_id?: string | null;
          duration_seconds?: number;
          ended_at?: string | null;
          id?: string;
          local_date?: string;
          note?: string | null;
          origin?: Database['public']['Enums']['data_origin'];
          platform_id?: string | null;
          row_version?: number;
          server_seq?: number;
          source?: Database['public']['Enums']['session_source'];
          started_at?: string | null;
          tz?: string;
          updated_at?: string;
          user_game_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'game_sessions_platform_id_fkey';
            columns: ['platform_id'];
            isOneToOne: false;
            referencedRelation: 'platforms';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'game_sessions_user_game_id_fkey';
            columns: ['user_game_id'];
            isOneToOne: false;
            referencedRelation: 'user_games';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'game_sessions_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      game_store_data: {
        Row: {
          developers: string[];
          game_id: string;
          is_free: boolean | null;
          itad_checked_at: string | null;
          itad_game_id: string | null;
          itad_status: string | null;
          itad_url: string | null;
          publishers: string[];
          steam_checked_at: string | null;
          steam_status: string | null;
          supports_linux: boolean | null;
          supports_mac: boolean | null;
          supports_windows: boolean | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          developers?: string[];
          game_id: string;
          is_free?: boolean | null;
          itad_checked_at?: string | null;
          itad_game_id?: string | null;
          itad_status?: string | null;
          itad_url?: string | null;
          publishers?: string[];
          steam_checked_at?: string | null;
          steam_status?: string | null;
          supports_linux?: boolean | null;
          supports_mac?: boolean | null;
          supports_windows?: boolean | null;
          updated_at?: string;
        };
        Update: {
          developers?: string[];
          game_id?: string;
          is_free?: boolean | null;
          itad_checked_at?: string | null;
          itad_game_id?: string | null;
          itad_status?: string | null;
          itad_url?: string | null;
          publishers?: string[];
          steam_checked_at?: string | null;
          steam_status?: string | null;
          supports_linux?: boolean | null;
          supports_mac?: boolean | null;
          supports_windows?: boolean | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'game_store_data_game_id_fkey';
            columns: ['game_id'];
            isOneToOne: true;
            referencedRelation: 'games';
            referencedColumns: ['id'];
          },
        ];
      };
      games: {
        Row: {
          app_type: string;
          banner_url: string | null;
          cover_url: string | null;
          created_at: string;
          created_by: string | null;
          first_release_on: string | null;
          first_release_precision: Database['public']['Enums']['date_precision'];
          id: string;
          merged_into_game_id: string | null;
          normalized_title: string;
          owner_user_id: string | null;
          summary: string | null;
          title: string;
          tracking_hint: Database['public']['Enums']['tracking_mode'] | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          app_type?: string;
          banner_url?: string | null;
          cover_url?: string | null;
          created_at?: string;
          created_by?: string | null;
          first_release_on?: string | null;
          first_release_precision?: Database['public']['Enums']['date_precision'];
          id?: string;
          merged_into_game_id?: string | null;
          normalized_title?: never;
          owner_user_id?: string | null;
          summary?: string | null;
          title: string;
          tracking_hint?: Database['public']['Enums']['tracking_mode'] | null;
          updated_at?: string;
        };
        Update: {
          app_type?: string;
          banner_url?: string | null;
          cover_url?: string | null;
          created_at?: string;
          created_by?: string | null;
          first_release_on?: string | null;
          first_release_precision?: Database['public']['Enums']['date_precision'];
          id?: string;
          merged_into_game_id?: string | null;
          normalized_title?: never;
          owner_user_id?: string | null;
          summary?: string | null;
          title?: string;
          tracking_hint?: Database['public']['Enums']['tracking_mode'] | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'games_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'games_merged_into_game_id_fkey';
            columns: ['merged_into_game_id'];
            isOneToOne: false;
            referencedRelation: 'games';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'games_owner_user_id_fkey';
            columns: ['owner_user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      genres: {
        Row: {
          created_at: string;
          id: string;
          igdb_id: number | null;
          name: string;
          slug: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          igdb_id?: number | null;
          name: string;
          slug: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          igdb_id?: number | null;
          name?: string;
          slug?: string;
        };
        Relationships: [];
      };
      import_runs: {
        Row: {
          counts: NonNullable<Json>;
          created_at: string;
          created_completion_ids: string[];
          created_user_game_ids: string[];
          id: string;
          integration_account_id: string | null;
          kind: string;
          undone_at: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          counts?: NonNullable<Json>;
          created_at?: string;
          created_completion_ids?: string[];
          created_user_game_ids?: string[];
          id?: string;
          integration_account_id?: string | null;
          kind: string;
          undone_at?: string | null;
          user_id?: string;
        };
        Update: {
          counts?: NonNullable<Json>;
          created_at?: string;
          created_completion_ids?: string[];
          created_user_game_ids?: string[];
          id?: string;
          integration_account_id?: string | null;
          kind?: string;
          undone_at?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'import_runs_integration_account_id_fkey';
            columns: ['integration_account_id'];
            isOneToOne: false;
            referencedRelation: 'integration_accounts';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'import_runs_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      import_suggestions: {
        Row: {
          candidate_game_id: string | null;
          created_at: string;
          entry_id: string | null;
          id: string;
          integration_account_id: string | null;
          kind: Database['public']['Enums']['suggestion_kind'];
          payload: NonNullable<Json>;
          resolved_at: string | null;
          status: Database['public']['Enums']['suggestion_status'];
          target_user_game_id: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          candidate_game_id?: string | null;
          created_at?: string;
          entry_id?: string | null;
          id?: string;
          integration_account_id?: string | null;
          kind: Database['public']['Enums']['suggestion_kind'];
          payload?: NonNullable<Json>;
          resolved_at?: string | null;
          status?: Database['public']['Enums']['suggestion_status'];
          target_user_game_id?: string | null;
          user_id?: string;
        };
        Update: {
          candidate_game_id?: string | null;
          created_at?: string;
          entry_id?: string | null;
          id?: string;
          integration_account_id?: string | null;
          kind?: Database['public']['Enums']['suggestion_kind'];
          payload?: NonNullable<Json>;
          resolved_at?: string | null;
          status?: Database['public']['Enums']['suggestion_status'];
          target_user_game_id?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'import_suggestions_candidate_game_id_fkey';
            columns: ['candidate_game_id'];
            isOneToOne: false;
            referencedRelation: 'games';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'import_suggestions_entry_id_fkey';
            columns: ['entry_id'];
            isOneToOne: false;
            referencedRelation: 'external_library_entries';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'import_suggestions_integration_account_id_fkey';
            columns: ['integration_account_id'];
            isOneToOne: false;
            referencedRelation: 'integration_accounts';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'import_suggestions_target_user_game_id_fkey';
            columns: ['target_user_game_id'];
            isOneToOne: false;
            referencedRelation: 'user_games';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'import_suggestions_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      integration_accounts: {
        Row: {
          created_at: string;
          display_name: string | null;
          external_account_id: string;
          id: string;
          last_error_code: string | null;
          last_sync_at: string | null;
          source: Database['public']['Enums']['integration_source'];
          status: Database['public']['Enums']['integration_status'];
          steam_account_created_at: string | null;
          steam_level: number | null;
          sync_on_open: boolean;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          display_name?: string | null;
          external_account_id: string;
          id?: string;
          last_error_code?: string | null;
          last_sync_at?: string | null;
          source: Database['public']['Enums']['integration_source'];
          status?: Database['public']['Enums']['integration_status'];
          steam_account_created_at?: string | null;
          steam_level?: number | null;
          sync_on_open?: boolean;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          display_name?: string | null;
          external_account_id?: string;
          id?: string;
          last_error_code?: string | null;
          last_sync_at?: string | null;
          source?: Database['public']['Enums']['integration_source'];
          status?: Database['public']['Enums']['integration_status'];
          steam_account_created_at?: string | null;
          steam_level?: number | null;
          sync_on_open?: boolean;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'integration_accounts_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      integration_credentials: {
        Row: {
          created_at: string;
          integration_account_id: string;
          user_id: string;
          vault_secret_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          integration_account_id: string;
          user_id: string;
          vault_secret_id: string;
        };
        Update: {
          created_at?: string;
          integration_account_id?: string;
          user_id?: string;
          vault_secret_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'integration_credentials_integration_account_id_fkey';
            columns: ['integration_account_id'];
            isOneToOne: true;
            referencedRelation: 'integration_accounts';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'integration_credentials_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      lab_dates: {
        Row: {
          today: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          today: string;
          user_id: string;
        };
        Update: {
          today?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'lab_dates_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: true;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      levels: {
        Row: {
          level: number;
          xp_required: number;
        };
        ComputedFields: never;
        Insert: {
          level: number;
          xp_required: number;
        };
        Update: {
          level?: number;
          xp_required?: number;
        };
        Relationships: [];
      };
      library_milestones: {
        Row: {
          amount: number;
          threshold: number;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          threshold: number;
        };
        Update: {
          amount?: number;
          threshold?: number;
        };
        Relationships: [];
      };
      pet_periods: {
        Row: {
          ended_at: string | null;
          id: string;
          reward_id: string;
          started_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          ended_at?: string | null;
          id?: string;
          reward_id: string;
          started_at?: string;
          user_id: string;
        };
        Update: {
          ended_at?: string | null;
          id?: string;
          reward_id?: string;
          started_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'pet_periods_reward_id_fkey';
            columns: ['reward_id'];
            isOneToOne: false;
            referencedRelation: 'rewards';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'pet_periods_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      platform_achievements: {
        Row: {
          active: boolean;
          category: string;
          created_at: string;
          criteria_key: string;
          description: string;
          icon: string;
          id: string;
          key: string;
          name: string;
          sort_order: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          category: string;
          created_at?: string;
          criteria_key: string;
          description: string;
          icon: string;
          id?: string;
          key: string;
          name: string;
          sort_order?: number;
          updated_at?: string;
        };
        Update: {
          active?: boolean;
          category?: string;
          created_at?: string;
          criteria_key?: string;
          description?: string;
          icon?: string;
          id?: string;
          key?: string;
          name?: string;
          sort_order?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      platforms: {
        Row: {
          created_at: string;
          id: string;
          igdb_id: number | null;
          kind: Database['public']['Enums']['platform_kind'];
          name: string;
          normalized_name: string | null;
          owner_user_id: string | null;
          parent_id: string | null;
          slug: string;
          sort_order: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          igdb_id?: number | null;
          kind: Database['public']['Enums']['platform_kind'];
          name: string;
          normalized_name?: string | null;
          owner_user_id?: string | null;
          parent_id?: string | null;
          slug: string;
          sort_order?: number;
        };
        Update: {
          created_at?: string;
          id?: string;
          igdb_id?: number | null;
          kind?: Database['public']['Enums']['platform_kind'];
          name?: string;
          normalized_name?: string | null;
          owner_user_id?: string | null;
          parent_id?: string | null;
          slug?: string;
          sort_order?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'platforms_owner_user_id_fkey';
            columns: ['owner_user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'platforms_parent_id_fkey';
            columns: ['parent_id'];
            isOneToOne: false;
            referencedRelation: 'platforms';
            referencedColumns: ['id'];
          },
        ];
      };
      playtime_snapshot_corrections: {
        Row: {
          corrected_at: string;
          id: string;
          new_total_seconds: number;
          previous_total_seconds: number;
          snapshot_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          corrected_at?: string;
          id?: string;
          new_total_seconds: number;
          previous_total_seconds: number;
          snapshot_id: string;
          user_id: string;
        };
        Update: {
          corrected_at?: string;
          id?: string;
          new_total_seconds?: number;
          previous_total_seconds?: number;
          snapshot_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'playtime_snapshot_corrections_snapshot_id_fkey';
            columns: ['snapshot_id'];
            isOneToOne: false;
            referencedRelation: 'playtime_snapshots';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'playtime_snapshot_corrections_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      playtime_snapshots: {
        Row: {
          as_of: string;
          as_of_date: string;
          created_at: string;
          id: string;
          integration_account_id: string | null;
          origin: Database['public']['Enums']['data_origin'];
          server_seq: number;
          source: Database['public']['Enums']['playtime_source'];
          total_seconds: number;
          user_game_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          as_of?: string;
          as_of_date?: never;
          created_at?: string;
          id: string;
          integration_account_id?: string | null;
          origin?: Database['public']['Enums']['data_origin'];
          server_seq?: number;
          source: Database['public']['Enums']['playtime_source'];
          total_seconds: number;
          user_game_id: string;
          user_id?: string;
        };
        Update: {
          as_of?: string;
          as_of_date?: never;
          created_at?: string;
          id?: string;
          integration_account_id?: string | null;
          origin?: Database['public']['Enums']['data_origin'];
          server_seq?: number;
          source?: Database['public']['Enums']['playtime_source'];
          total_seconds?: number;
          user_game_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'playtime_snapshots_integration_account_id_fkey';
            columns: ['integration_account_id'];
            isOneToOne: false;
            referencedRelation: 'integration_accounts';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'playtime_snapshots_user_game_id_fkey';
            columns: ['user_game_id'];
            isOneToOne: false;
            referencedRelation: 'user_games';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'playtime_snapshots_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      posts: {
        Row: {
          body: string;
          capture_id: string | null;
          created_at: string;
          id: string;
          user_game_id: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          body: string;
          capture_id?: string | null;
          created_at?: string;
          id: string;
          user_game_id?: string | null;
          user_id: string;
        };
        Update: {
          body?: string;
          capture_id?: string | null;
          created_at?: string;
          id?: string;
          user_game_id?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'posts_capture_id_fkey';
            columns: ['capture_id'];
            isOneToOne: false;
            referencedRelation: 'captures';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'posts_user_game_id_fkey';
            columns: ['user_game_id'];
            isOneToOne: false;
            referencedRelation: 'user_games';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'posts_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      price_lows: {
        Row: {
          amount: number;
          country: string;
          currency: string;
          game_id: string;
          lowest_on: string | null;
          observed_at: string;
          source: string;
          store: string | null;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          country?: string;
          currency?: string;
          game_id: string;
          lowest_on?: string | null;
          observed_at?: string;
          source?: string;
          store?: string | null;
        };
        Update: {
          amount?: number;
          country?: string;
          currency?: string;
          game_id?: string;
          lowest_on?: string | null;
          observed_at?: string;
          source?: string;
          store?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'price_lows_game_id_fkey';
            columns: ['game_id'];
            isOneToOne: false;
            referencedRelation: 'games';
            referencedColumns: ['id'];
          },
        ];
      };
      price_observations: {
        Row: {
          amount: number;
          country: string;
          currency: string;
          discount_percent: number | null;
          game_id: string;
          id: string;
          is_free: boolean;
          observed_at: string;
          regular_amount: number | null;
          source: string;
          store: string;
          url: string | null;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          country?: string;
          currency?: string;
          discount_percent?: number | null;
          game_id: string;
          id?: string;
          is_free?: boolean;
          observed_at?: string;
          regular_amount?: number | null;
          source: string;
          store: string;
          url?: string | null;
        };
        Update: {
          amount?: number;
          country?: string;
          currency?: string;
          discount_percent?: number | null;
          game_id?: string;
          id?: string;
          is_free?: boolean;
          observed_at?: string;
          regular_amount?: number | null;
          source?: string;
          store?: string;
          url?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'price_observations_game_id_fkey';
            columns: ['game_id'];
            isOneToOne: false;
            referencedRelation: 'games';
            referencedColumns: ['id'];
          },
        ];
      };
      profile_banners: {
        Row: {
          reward_id: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          reward_id: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          reward_id?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'profile_banners_reward_id_fkey';
            columns: ['reward_id'];
            isOneToOne: false;
            referencedRelation: 'rewards';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'profile_banners_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: true;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      profile_bios: {
        Row: {
          bio: string | null;
          created_at: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          bio?: string | null;
          created_at?: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          bio?: string | null;
          created_at?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'profile_bios_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: true;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      profile_showcase: {
        Row: {
          created_at: string;
          slot: number;
          user_id: string;
          user_platform_achievement_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          slot: number;
          user_id: string;
          user_platform_achievement_id: string;
        };
        Update: {
          created_at?: string;
          slot?: number;
          user_id?: string;
          user_platform_achievement_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'profile_showcase_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'profile_showcase_user_platform_achievement_id_fkey';
            columns: ['user_platform_achievement_id'];
            isOneToOne: false;
            referencedRelation: 'user_platform_achievements';
            referencedColumns: ['id'];
          },
        ];
      };
      profiles: {
        Row: {
          avatar_path: string | null;
          created_at: string;
          display_name: string;
          equipped_border_reward_id: string | null;
          equipped_title_reward_id: string | null;
          id: string;
          updated_at: string;
          username: string;
        };
        ComputedFields: never;
        Insert: {
          avatar_path?: string | null;
          created_at?: string;
          display_name: string;
          equipped_border_reward_id?: string | null;
          equipped_title_reward_id?: string | null;
          id: string;
          updated_at?: string;
          username: string;
        };
        Update: {
          avatar_path?: string | null;
          created_at?: string;
          display_name?: string;
          equipped_border_reward_id?: string | null;
          equipped_title_reward_id?: string | null;
          id?: string;
          updated_at?: string;
          username?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'profiles_equipped_border_reward_id_fkey';
            columns: ['equipped_border_reward_id'];
            isOneToOne: false;
            referencedRelation: 'rewards';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'profiles_equipped_title_reward_id_fkey';
            columns: ['equipped_title_reward_id'];
            isOneToOne: false;
            referencedRelation: 'rewards';
            referencedColumns: ['id'];
          },
        ];
      };
      quest_periods: {
        Row: {
          ended_at: string | null;
          id: string;
          reward_id: string;
          started_at: string;
          track: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          ended_at?: string | null;
          id?: string;
          reward_id: string;
          started_at?: string;
          track: string;
          user_id: string;
        };
        Update: {
          ended_at?: string | null;
          id?: string;
          reward_id?: string;
          started_at?: string;
          track?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'quest_periods_reward_id_fkey';
            columns: ['reward_id'];
            isOneToOne: false;
            referencedRelation: 'rewards';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'quest_periods_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      quests: {
        Row: {
          created_at: string;
          event_series: string | null;
          genres: string[] | null;
          key: string;
          metric: string;
          reward_id: string | null;
          sort_order: number;
          target: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          event_series?: string | null;
          genres?: string[] | null;
          key: string;
          metric: string;
          reward_id?: string | null;
          sort_order: number;
          target: number;
        };
        Update: {
          created_at?: string;
          event_series?: string | null;
          genres?: string[] | null;
          key?: string;
          metric?: string;
          reward_id?: string | null;
          sort_order?: number;
          target?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'quests_reward_id_fkey';
            columns: ['reward_id'];
            isOneToOne: false;
            referencedRelation: 'rewards';
            referencedColumns: ['id'];
          },
        ];
      };
      reactions: {
        Row: {
          activity_id: string;
          created_at: string;
          kind: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          activity_id: string;
          created_at?: string;
          kind?: string;
          user_id: string;
        };
        Update: {
          activity_id?: string;
          created_at?: string;
          kind?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'reactions_activity_id_fkey';
            columns: ['activity_id'];
            isOneToOne: false;
            referencedRelation: 'activities';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'reactions_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      rewards: {
        Row: {
          asset_ref: string | null;
          by_quests: boolean;
          collection: string | null;
          created_at: string;
          edition_style: string | null;
          edition_tier: number | null;
          edition_year: number | null;
          event_edition: string | null;
          event_series: string | null;
          id: string;
          key: string;
          min_level: number | null;
          name: string;
          rarity: string | null;
          requires_reward_id: string | null;
          sort_order: number;
          type: Database['public']['Enums']['reward_type'];
          unlock_achievement_id: string | null;
          unlock_level: number | null;
          unlock_tier: Database['public']['Enums']['achievement_tier'] | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          asset_ref?: string | null;
          by_quests?: boolean;
          collection?: string | null;
          created_at?: string;
          edition_style?: string | null;
          edition_tier?: number | null;
          edition_year?: number | null;
          event_edition?: string | null;
          event_series?: string | null;
          id?: string;
          key: string;
          min_level?: number | null;
          name: string;
          rarity?: string | null;
          requires_reward_id?: string | null;
          sort_order?: number;
          type: Database['public']['Enums']['reward_type'];
          unlock_achievement_id?: string | null;
          unlock_level?: number | null;
          unlock_tier?: Database['public']['Enums']['achievement_tier'] | null;
          updated_at?: string;
        };
        Update: {
          asset_ref?: string | null;
          by_quests?: boolean;
          collection?: string | null;
          created_at?: string;
          edition_style?: string | null;
          edition_tier?: number | null;
          edition_year?: number | null;
          event_edition?: string | null;
          event_series?: string | null;
          id?: string;
          key?: string;
          min_level?: number | null;
          name?: string;
          rarity?: string | null;
          requires_reward_id?: string | null;
          sort_order?: number;
          type?: Database['public']['Enums']['reward_type'];
          unlock_achievement_id?: string | null;
          unlock_level?: number | null;
          unlock_tier?: Database['public']['Enums']['achievement_tier'] | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'rewards_event_edition_fkey';
            columns: ['event_series', 'event_edition'];
            isOneToOne: false;
            referencedRelation: 'events';
            referencedColumns: ['series', 'key'];
          },
          {
            foreignKeyName: 'rewards_min_level_fkey';
            columns: ['min_level'];
            isOneToOne: false;
            referencedRelation: 'levels';
            referencedColumns: ['level'];
          },
          {
            foreignKeyName: 'rewards_requires_reward_id_fkey';
            columns: ['requires_reward_id'];
            isOneToOne: false;
            referencedRelation: 'rewards';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'rewards_unlock_achievement_id_fkey';
            columns: ['unlock_achievement_id'];
            isOneToOne: false;
            referencedRelation: 'platform_achievements';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'rewards_unlock_level_fkey';
            columns: ['unlock_level'];
            isOneToOne: false;
            referencedRelation: 'levels';
            referencedColumns: ['level'];
          },
        ];
      };
      user_game_achievements: {
        Row: {
          client_created_at: string | null;
          created_at: string;
          custom_name: string | null;
          date_precision: Database['public']['Enums']['date_precision'];
          deleted_at: string | null;
          deleted_batch_id: string | null;
          description: string | null;
          icon_url: string | null;
          id: string;
          origin: Database['public']['Enums']['data_origin'];
          row_version: number;
          server_seq: number;
          unlocked_on: string | null;
          updated_at: string;
          user_game_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          client_created_at?: string | null;
          created_at?: string;
          custom_name?: string | null;
          date_precision: Database['public']['Enums']['date_precision'];
          deleted_at?: string | null;
          deleted_batch_id?: string | null;
          description?: string | null;
          icon_url?: string | null;
          id: string;
          origin?: Database['public']['Enums']['data_origin'];
          row_version?: number;
          server_seq?: number;
          unlocked_on?: string | null;
          updated_at?: string;
          user_game_id: string;
          user_id?: string;
        };
        Update: {
          client_created_at?: string | null;
          created_at?: string;
          custom_name?: string | null;
          date_precision?: Database['public']['Enums']['date_precision'];
          deleted_at?: string | null;
          deleted_batch_id?: string | null;
          description?: string | null;
          icon_url?: string | null;
          id?: string;
          origin?: Database['public']['Enums']['data_origin'];
          row_version?: number;
          server_seq?: number;
          unlocked_on?: string | null;
          updated_at?: string;
          user_game_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'user_game_achievements_user_game_id_fkey';
            columns: ['user_game_id'];
            isOneToOne: false;
            referencedRelation: 'user_games';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'user_game_achievements_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      user_game_platforms: {
        Row: {
          client_created_at: string | null;
          created_at: string;
          deleted_at: string | null;
          deleted_batch_id: string | null;
          id: string;
          origin: Database['public']['Enums']['data_origin'];
          platform_id: string;
          row_version: number;
          server_seq: number;
          updated_at: string;
          user_game_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          client_created_at?: string | null;
          created_at?: string;
          deleted_at?: string | null;
          deleted_batch_id?: string | null;
          id: string;
          origin?: Database['public']['Enums']['data_origin'];
          platform_id: string;
          row_version?: number;
          server_seq?: number;
          updated_at?: string;
          user_game_id: string;
          user_id?: string;
        };
        Update: {
          client_created_at?: string | null;
          created_at?: string;
          deleted_at?: string | null;
          deleted_batch_id?: string | null;
          id?: string;
          origin?: Database['public']['Enums']['data_origin'];
          platform_id?: string;
          row_version?: number;
          server_seq?: number;
          updated_at?: string;
          user_game_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'user_game_platforms_platform_id_fkey';
            columns: ['platform_id'];
            isOneToOne: false;
            referencedRelation: 'platforms';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'user_game_platforms_user_game_id_fkey';
            columns: ['user_game_id'];
            isOneToOne: false;
            referencedRelation: 'user_games';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'user_game_platforms_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      user_game_private_notes: {
        Row: {
          body: string;
          client_created_at: string | null;
          created_at: string;
          deleted_at: string | null;
          deleted_batch_id: string | null;
          id: string;
          origin: Database['public']['Enums']['data_origin'];
          row_version: number;
          server_seq: number;
          updated_at: string;
          user_game_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          body?: string;
          client_created_at?: string | null;
          created_at?: string;
          deleted_at?: string | null;
          deleted_batch_id?: string | null;
          id: string;
          origin?: Database['public']['Enums']['data_origin'];
          row_version?: number;
          server_seq?: number;
          updated_at?: string;
          user_game_id: string;
          user_id?: string;
        };
        Update: {
          body?: string;
          client_created_at?: string | null;
          created_at?: string;
          deleted_at?: string | null;
          deleted_batch_id?: string | null;
          id?: string;
          origin?: Database['public']['Enums']['data_origin'];
          row_version?: number;
          server_seq?: number;
          updated_at?: string;
          user_game_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'user_game_private_notes_user_game_id_fkey';
            columns: ['user_game_id'];
            isOneToOne: true;
            referencedRelation: 'user_games';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'user_game_private_notes_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      user_game_status_events: {
        Row: {
          created_at: string;
          date_precision: Database['public']['Enums']['date_precision'];
          from_status: Database['public']['Enums']['user_game_status'] | null;
          hold_reason: Database['public']['Enums']['hold_reason'] | null;
          id: string;
          local_date: string | null;
          note: string | null;
          occurred_at: string;
          origin: Database['public']['Enums']['data_origin'];
          server_seq: number;
          to_status: Database['public']['Enums']['user_game_status'];
          user_game_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          date_precision?: Database['public']['Enums']['date_precision'];
          from_status?: Database['public']['Enums']['user_game_status'] | null;
          hold_reason?: Database['public']['Enums']['hold_reason'] | null;
          id?: string;
          local_date?: string | null;
          note?: string | null;
          occurred_at?: string;
          origin?: Database['public']['Enums']['data_origin'];
          server_seq?: number;
          to_status: Database['public']['Enums']['user_game_status'];
          user_game_id: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          date_precision?: Database['public']['Enums']['date_precision'];
          from_status?: Database['public']['Enums']['user_game_status'] | null;
          hold_reason?: Database['public']['Enums']['hold_reason'] | null;
          id?: string;
          local_date?: string | null;
          note?: string | null;
          occurred_at?: string;
          origin?: Database['public']['Enums']['data_origin'];
          server_seq?: number;
          to_status?: Database['public']['Enums']['user_game_status'];
          user_game_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'user_game_status_events_user_game_id_fkey';
            columns: ['user_game_id'];
            isOneToOne: false;
            referencedRelation: 'user_games';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'user_game_status_events_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      user_games: {
        Row: {
          added_on: string | null;
          added_precision: Database['public']['Enums']['date_precision'];
          client_created_at: string | null;
          created_at: string;
          deleted_at: string | null;
          deleted_batch_id: string | null;
          excluded_playtime_sources: Database['public']['Enums']['playtime_source'][];
          favorite: boolean;
          featured_slot: number | null;
          forced_playtime_sources: Database['public']['Enums']['playtime_source'][];
          game_id: string;
          hold_reason: Database['public']['Enums']['hold_reason'] | null;
          id: string;
          masterpiece: boolean;
          origin: Database['public']['Enums']['data_origin'];
          primary_platform_id: string | null;
          progress_percent: number | null;
          rating: number | null;
          review: string | null;
          row_version: number;
          server_seq: number;
          status: Database['public']['Enums']['user_game_status'];
          status_changed_at: string;
          status_note: string | null;
          tracking_mode: Database['public']['Enums']['tracking_mode'];
          updated_at: string;
          user_id: string;
          visibility: Database['public']['Enums']['visibility'];
        };
        ComputedFields: never;
        Insert: {
          added_on?: string | null;
          added_precision?: Database['public']['Enums']['date_precision'];
          client_created_at?: string | null;
          created_at?: string;
          deleted_at?: string | null;
          deleted_batch_id?: string | null;
          excluded_playtime_sources?: Database['public']['Enums']['playtime_source'][];
          favorite?: boolean;
          featured_slot?: number | null;
          forced_playtime_sources?: Database['public']['Enums']['playtime_source'][];
          game_id: string;
          hold_reason?: Database['public']['Enums']['hold_reason'] | null;
          id: string;
          masterpiece?: boolean;
          origin?: Database['public']['Enums']['data_origin'];
          primary_platform_id?: string | null;
          progress_percent?: number | null;
          rating?: number | null;
          review?: string | null;
          row_version?: number;
          server_seq?: number;
          status?: Database['public']['Enums']['user_game_status'];
          status_changed_at?: string;
          status_note?: string | null;
          tracking_mode?: Database['public']['Enums']['tracking_mode'];
          updated_at?: string;
          user_id?: string;
          visibility?: Database['public']['Enums']['visibility'];
        };
        Update: {
          added_on?: string | null;
          added_precision?: Database['public']['Enums']['date_precision'];
          client_created_at?: string | null;
          created_at?: string;
          deleted_at?: string | null;
          deleted_batch_id?: string | null;
          excluded_playtime_sources?: Database['public']['Enums']['playtime_source'][];
          favorite?: boolean;
          featured_slot?: number | null;
          forced_playtime_sources?: Database['public']['Enums']['playtime_source'][];
          game_id?: string;
          hold_reason?: Database['public']['Enums']['hold_reason'] | null;
          id?: string;
          masterpiece?: boolean;
          origin?: Database['public']['Enums']['data_origin'];
          primary_platform_id?: string | null;
          progress_percent?: number | null;
          rating?: number | null;
          review?: string | null;
          row_version?: number;
          server_seq?: number;
          status?: Database['public']['Enums']['user_game_status'];
          status_changed_at?: string;
          status_note?: string | null;
          tracking_mode?: Database['public']['Enums']['tracking_mode'];
          updated_at?: string;
          user_id?: string;
          visibility?: Database['public']['Enums']['visibility'];
        };
        Relationships: [
          {
            foreignKeyName: 'user_games_game_id_fkey';
            columns: ['game_id'];
            isOneToOne: false;
            referencedRelation: 'games';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'user_games_primary_platform_id_fkey';
            columns: ['primary_platform_id'];
            isOneToOne: false;
            referencedRelation: 'platforms';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'user_games_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      user_level_ups: {
        Row: {
          created_at: string;
          id: string;
          level: number;
          origin: Database['public']['Enums']['data_origin'];
          server_seq: number;
          user_id: string;
          xp_event_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          level: number;
          origin?: Database['public']['Enums']['data_origin'];
          server_seq?: number;
          user_id: string;
          xp_event_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          level?: number;
          origin?: Database['public']['Enums']['data_origin'];
          server_seq?: number;
          user_id?: string;
          xp_event_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'user_level_ups_level_fkey';
            columns: ['level'];
            isOneToOne: false;
            referencedRelation: 'levels';
            referencedColumns: ['level'];
          },
          {
            foreignKeyName: 'user_level_ups_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'user_level_ups_xp_event_id_fkey';
            columns: ['xp_event_id'];
            isOneToOne: false;
            referencedRelation: 'xp_events';
            referencedColumns: ['id'];
          },
        ];
      };
      user_levels: {
        Row: {
          level: number;
          total_xp: number;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          level?: number;
          total_xp?: number;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          level?: number;
          total_xp?: number;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'user_levels_level_fkey';
            columns: ['level'];
            isOneToOne: false;
            referencedRelation: 'levels';
            referencedColumns: ['level'];
          },
          {
            foreignKeyName: 'user_levels_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: true;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      user_pets: {
        Row: {
          level: number;
          reward_id: string;
          updated_at: string;
          user_id: string;
          xp: number;
        };
        ComputedFields: never;
        Insert: {
          level?: number;
          reward_id: string;
          updated_at?: string;
          user_id: string;
          xp?: number;
        };
        Update: {
          level?: number;
          reward_id?: string;
          updated_at?: string;
          user_id?: string;
          xp?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'user_pets_reward_id_fkey';
            columns: ['reward_id'];
            isOneToOne: false;
            referencedRelation: 'rewards';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'user_pets_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      user_platform_achievements: {
        Row: {
          achievement_id: string;
          created_at: string;
          evidence: NonNullable<Json>;
          id: string;
          origin: Database['public']['Enums']['data_origin'];
          server_seq: number;
          tier: Database['public']['Enums']['achievement_tier'];
          unlocked_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          achievement_id: string;
          created_at?: string;
          evidence: NonNullable<Json>;
          id?: string;
          origin?: Database['public']['Enums']['data_origin'];
          server_seq?: number;
          tier: Database['public']['Enums']['achievement_tier'];
          unlocked_at?: string;
          user_id: string;
        };
        Update: {
          achievement_id?: string;
          created_at?: string;
          evidence?: NonNullable<Json>;
          id?: string;
          origin?: Database['public']['Enums']['data_origin'];
          server_seq?: number;
          tier?: Database['public']['Enums']['achievement_tier'];
          unlocked_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'user_platform_achievements_achievement_id_fkey';
            columns: ['achievement_id'];
            isOneToOne: false;
            referencedRelation: 'platform_achievements';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'user_platform_achievements_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      user_rewards: {
        Row: {
          created_at: string;
          evidence: Json | null;
          id: string;
          origin: Database['public']['Enums']['data_origin'];
          reward_id: string;
          server_seq: number;
          unlocked_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          evidence?: Json | null;
          id?: string;
          origin?: Database['public']['Enums']['data_origin'];
          reward_id: string;
          server_seq?: number;
          unlocked_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          evidence?: Json | null;
          id?: string;
          origin?: Database['public']['Enums']['data_origin'];
          reward_id?: string;
          server_seq?: number;
          unlocked_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'user_rewards_reward_id_fkey';
            columns: ['reward_id'];
            isOneToOne: false;
            referencedRelation: 'rewards';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'user_rewards_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      user_roles: {
        Row: {
          granted_at: string;
          granted_by: string | null;
          role: Database['public']['Enums']['app_role'];
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          granted_at?: string;
          granted_by?: string | null;
          role: Database['public']['Enums']['app_role'];
          user_id: string;
        };
        Update: {
          granted_at?: string;
          granted_by?: string | null;
          role?: Database['public']['Enums']['app_role'];
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'user_roles_granted_by_fkey';
            columns: ['granted_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'user_roles_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      user_settings: {
        Row: {
          achievements_visibility: Database['public']['Enums']['visibility'];
          character_look: Json | null;
          currency: string;
          default_capture_visibility: Database['public']['Enums']['visibility'];
          default_completion_visibility: Database['public']['Enums']['visibility'];
          default_game_visibility: Database['public']['Enums']['visibility'];
          default_moment_visibility: Database['public']['Enums']['visibility'];
          import_visibility_prompt_dismissed_at: string | null;
          library_visibility: Database['public']['Enums']['visibility'];
          locale: string;
          onboarding_completed_at: string | null;
          profile_visibility: Database['public']['Enums']['visibility'];
          room_decor_reward_id: string | null;
          row_version: number;
          server_seq: number;
          stats_visibility: Database['public']['Enums']['visibility'];
          timezone: string;
          updated_at: string;
          user_id: string;
          wishlist_visibility: Database['public']['Enums']['visibility'];
        };
        ComputedFields: never;
        Insert: {
          achievements_visibility?: Database['public']['Enums']['visibility'];
          character_look?: Json | null;
          currency?: string;
          default_capture_visibility?: Database['public']['Enums']['visibility'];
          default_completion_visibility?: Database['public']['Enums']['visibility'];
          default_game_visibility?: Database['public']['Enums']['visibility'];
          default_moment_visibility?: Database['public']['Enums']['visibility'];
          import_visibility_prompt_dismissed_at?: string | null;
          library_visibility?: Database['public']['Enums']['visibility'];
          locale?: string;
          onboarding_completed_at?: string | null;
          profile_visibility?: Database['public']['Enums']['visibility'];
          room_decor_reward_id?: string | null;
          row_version?: number;
          server_seq?: number;
          stats_visibility?: Database['public']['Enums']['visibility'];
          timezone?: string;
          updated_at?: string;
          user_id: string;
          wishlist_visibility?: Database['public']['Enums']['visibility'];
        };
        Update: {
          achievements_visibility?: Database['public']['Enums']['visibility'];
          character_look?: Json | null;
          currency?: string;
          default_capture_visibility?: Database['public']['Enums']['visibility'];
          default_completion_visibility?: Database['public']['Enums']['visibility'];
          default_game_visibility?: Database['public']['Enums']['visibility'];
          default_moment_visibility?: Database['public']['Enums']['visibility'];
          import_visibility_prompt_dismissed_at?: string | null;
          library_visibility?: Database['public']['Enums']['visibility'];
          locale?: string;
          onboarding_completed_at?: string | null;
          profile_visibility?: Database['public']['Enums']['visibility'];
          room_decor_reward_id?: string | null;
          row_version?: number;
          server_seq?: number;
          stats_visibility?: Database['public']['Enums']['visibility'];
          timezone?: string;
          updated_at?: string;
          user_id?: string;
          wishlist_visibility?: Database['public']['Enums']['visibility'];
        };
        Relationships: [
          {
            foreignKeyName: 'user_settings_room_decor_reward_id_fkey';
            columns: ['room_decor_reward_id'];
            isOneToOne: false;
            referencedRelation: 'rewards';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'user_settings_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: true;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      wishlist_items: {
        Row: {
          accept_price_max: number | null;
          accept_price_min: number | null;
          client_created_at: string | null;
          converted_at: string | null;
          converted_user_game_id: string | null;
          created_at: string;
          currency: string;
          current_price_amount: number | null;
          current_price_checked_at: string | null;
          deleted_at: string | null;
          deleted_batch_id: string | null;
          game_id: string;
          id: string;
          lowest_price_amount: number | null;
          lowest_price_on: string | null;
          lowest_price_store: string | null;
          note: string | null;
          origin: Database['public']['Enums']['data_origin'];
          paid_amount: number | null;
          platform_id: string | null;
          priority: number | null;
          row_version: number;
          server_seq: number;
          updated_at: string;
          user_id: string;
          visibility: Database['public']['Enums']['visibility'];
        };
        ComputedFields: never;
        Insert: {
          accept_price_max?: number | null;
          accept_price_min?: number | null;
          client_created_at?: string | null;
          converted_at?: string | null;
          converted_user_game_id?: string | null;
          created_at?: string;
          currency?: string;
          current_price_amount?: number | null;
          current_price_checked_at?: string | null;
          deleted_at?: string | null;
          deleted_batch_id?: string | null;
          game_id: string;
          id: string;
          lowest_price_amount?: number | null;
          lowest_price_on?: string | null;
          lowest_price_store?: string | null;
          note?: string | null;
          origin?: Database['public']['Enums']['data_origin'];
          paid_amount?: number | null;
          platform_id?: string | null;
          priority?: number | null;
          row_version?: number;
          server_seq?: number;
          updated_at?: string;
          user_id?: string;
          visibility?: Database['public']['Enums']['visibility'];
        };
        Update: {
          accept_price_max?: number | null;
          accept_price_min?: number | null;
          client_created_at?: string | null;
          converted_at?: string | null;
          converted_user_game_id?: string | null;
          created_at?: string;
          currency?: string;
          current_price_amount?: number | null;
          current_price_checked_at?: string | null;
          deleted_at?: string | null;
          deleted_batch_id?: string | null;
          game_id?: string;
          id?: string;
          lowest_price_amount?: number | null;
          lowest_price_on?: string | null;
          lowest_price_store?: string | null;
          note?: string | null;
          origin?: Database['public']['Enums']['data_origin'];
          paid_amount?: number | null;
          platform_id?: string | null;
          priority?: number | null;
          row_version?: number;
          server_seq?: number;
          updated_at?: string;
          user_id?: string;
          visibility?: Database['public']['Enums']['visibility'];
        };
        Relationships: [
          {
            foreignKeyName: 'wishlist_items_converted_user_game_id_fkey';
            columns: ['converted_user_game_id'];
            isOneToOne: false;
            referencedRelation: 'user_games';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'wishlist_items_game_id_fkey';
            columns: ['game_id'];
            isOneToOne: false;
            referencedRelation: 'games';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'wishlist_items_platform_id_fkey';
            columns: ['platform_id'];
            isOneToOne: false;
            referencedRelation: 'platforms';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'wishlist_items_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      xp_events: {
        Row: {
          amount: number;
          created_at: string;
          id: string;
          local_date: string;
          origin: Database['public']['Enums']['data_origin'];
          rule_key: string;
          server_seq: number;
          source_id: string;
          source_type: string;
          user_id: string;
          voids_event_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          created_at?: string;
          id?: string;
          local_date: string;
          origin?: Database['public']['Enums']['data_origin'];
          rule_key: string;
          server_seq?: number;
          source_id: string;
          source_type: string;
          user_id: string;
          voids_event_id?: string | null;
        };
        Update: {
          amount?: number;
          created_at?: string;
          id?: string;
          local_date?: string;
          origin?: Database['public']['Enums']['data_origin'];
          rule_key?: string;
          server_seq?: number;
          source_id?: string;
          source_type?: string;
          user_id?: string;
          voids_event_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'xp_events_rule_key_fkey';
            columns: ['rule_key'];
            isOneToOne: false;
            referencedRelation: 'xp_rules';
            referencedColumns: ['rule_key'];
          },
          {
            foreignKeyName: 'xp_events_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'xp_events_voids_event_id_fkey';
            columns: ['voids_event_id'];
            isOneToOne: false;
            referencedRelation: 'xp_events';
            referencedColumns: ['id'];
          },
        ];
      };
      xp_rules: {
        Row: {
          active: boolean;
          amount: number;
          created_at: string;
          daily_cap: number | null;
          description: string;
          rule_key: string;
          source_type: string;
          uniqueness: string;
          updated_at: string;
          version: number;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          amount: number;
          created_at?: string;
          daily_cap?: number | null;
          description: string;
          rule_key: string;
          source_type: string;
          uniqueness?: string;
          updated_at?: string;
          version?: number;
        };
        Update: {
          active?: boolean;
          amount?: number;
          created_at?: string;
          daily_cap?: number | null;
          description?: string;
          rule_key?: string;
          source_type?: string;
          uniqueness?: string;
          updated_at?: string;
          version?: number;
        };
        Relationships: [];
      };
    };
    Views: {
      v_journey_events: {
        Row: {
          date_precision: Database['public']['Enums']['date_precision'] | null;
          duration_seconds: number | null;
          effective_visibility: Database['public']['Enums']['visibility'] | null;
          event_type: string | null;
          local_date: string | null;
          origin: Database['public']['Enums']['data_origin'] | null;
          platform_id: string | null;
          source_id: string | null;
          to_status: Database['public']['Enums']['user_game_status'] | null;
          user_game_id: string | null;
          user_id: string | null;
        };
        ComputedFields: never;
        Relationships: [];
      };
    };
    Functions: {
      activity_comments: {
        Args: { p_activity_id: string };
        Returns: {
          author_id: string;
          avatar_path: string;
          body: string;
          can_delete: boolean;
          comment_id: string;
          created_at: string;
          display_name: string;
          username: string;
        }[];
      };
      activity_heatmap: {
        Args: { p_include_imports?: boolean; p_user_id?: string; p_year: number };
        Returns: Json;
      };
      add_comment: { Args: { p_activity_id: string; p_body: string }; Returns: string };
      add_to_collection: {
        Args: { p_collection_id: string; p_entry_id: string; p_user_game_id: string };
        Returns: string;
      };
      add_to_library: {
        Args: {
          p_completed_on?: string;
          p_completed_precision?: Database['public']['Enums']['date_precision'];
          p_completion_id?: string;
          p_game_id: string;
          p_hold_reason?: Database['public']['Enums']['hold_reason'];
          p_platform_ids?: string[];
          p_status?: Database['public']['Enums']['user_game_status'];
          p_tracking_mode?: Database['public']['Enums']['tracking_mode'];
          p_user_game_id: string;
          p_visibility?: Database['public']['Enums']['visibility'];
        };
        Returns: {
          added_on: string | null;
          added_precision: Database['public']['Enums']['date_precision'];
          client_created_at: string | null;
          created_at: string;
          deleted_at: string | null;
          deleted_batch_id: string | null;
          excluded_playtime_sources: Database['public']['Enums']['playtime_source'][];
          favorite: boolean;
          featured_slot: number | null;
          forced_playtime_sources: Database['public']['Enums']['playtime_source'][];
          game_id: string;
          hold_reason: Database['public']['Enums']['hold_reason'] | null;
          id: string;
          masterpiece: boolean;
          origin: Database['public']['Enums']['data_origin'];
          primary_platform_id: string | null;
          progress_percent: number | null;
          rating: number | null;
          review: string | null;
          row_version: number;
          server_seq: number;
          status: Database['public']['Enums']['user_game_status'];
          status_changed_at: string;
          status_note: string | null;
          tracking_mode: Database['public']['Enums']['tracking_mode'];
          updated_at: string;
          user_id: string;
          visibility: Database['public']['Enums']['visibility'];
        };
        SetofOptions: {
          from: '*';
          to: 'user_games';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      apply_import_visibility_default: { Args: Record<PropertyKey, never>; Returns: Json };
      block_user: { Args: { p_user_id: string }; Returns: undefined };
      cancel_request: { Args: { p_friendship_id: string }; Returns: undefined };
      cancel_session: { Args: Record<PropertyKey, never>; Returns: boolean };
      catalog_cache_get: { Args: { p_key: string }; Returns: Json };
      catalog_cache_put: {
        Args: { p_key: string; p_payload: Json; p_ttl_seconds: number };
        Returns: undefined;
      };
      catalog_import_game: {
        Args: {
          p_banner_url?: string;
          p_cover_url?: string;
          p_external_id: string;
          p_first_release_on?: string;
          p_first_release_precision: Database['public']['Enums']['date_precision'];
          p_genre_ids: string[];
          p_platform_ids: string[];
          p_relations: Json;
          p_source: Database['public']['Enums']['external_source'];
          p_title: string;
          p_tracking_hint?: Database['public']['Enums']['tracking_mode'];
          p_url?: string;
        };
        Returns: {
          created: boolean;
          game_id: string;
        }[];
      };
      catalog_link_external_refs: {
        Args: { p_pairs: Json; p_source: Database['public']['Enums']['external_source'] };
        Returns: number;
      };
      catalog_lookup: {
        Args: {
          p_external_ids: string[];
          p_source: Database['public']['Enums']['external_source'];
          p_user_id: string;
        };
        Returns: {
          external_id: string;
          game_id: string;
          user_game_id: string;
        }[];
      };
      catalog_prices: { Args: { p_country?: string; p_game_ids: string[] }; Returns: Json };
      choose_quest: { Args: { p_reward_id: string }; Returns: undefined };
      claim_event_prize: { Args: { p_event_key: string; p_reward_id: string }; Returns: undefined };
      claim_gift: { Args: { p_event_key: string }; Returns: undefined };
      claim_skin: { Args: { p_reward_id: string }; Returns: undefined };
      claim_year_gift: { Args: { p_year: number }; Returns: Json };
      clear_export_paths: { Args: { p_request_ids: string[] }; Returns: number };
      community_captures: {
        Args: {
          p_before?: string;
          p_before_id?: string;
          p_limit?: number;
          p_query?: string;
          p_scope?: string;
          p_user?: string;
        };
        Returns: {
          avatar_path: string;
          caption: string;
          capture_id: string;
          created_at: string;
          display_name: string;
          game_title: string;
          storage_path: string;
          thumb_path: string;
          user_id: string;
          username: string;
        }[];
      };
      community_reviews: {
        Args: {
          p_before?: string;
          p_before_id?: string;
          p_limit?: number;
          p_min_rating?: number;
          p_query?: string;
          p_scope?: string;
          p_user?: string;
        };
        Returns: {
          avatar_path: string;
          banner_url: string;
          completion_count: number;
          cover_url: string;
          display_name: string;
          game_title: string;
          masterpiece: boolean;
          playtime_seconds: number;
          rating: number;
          review: string;
          updated_at: string;
          user_game_id: string;
          user_id: string;
          username: string;
        }[];
      };
      companion_completions: {
        Args: { p_companion_id: string };
        Returns: {
          completed_on: string;
          completion_id: string;
          cover_url: string;
          date_precision: Database['public']['Enums']['date_precision'];
          game_id: string;
          game_title: string;
          kind: Database['public']['Enums']['completion_kind'];
          mode: Database['public']['Enums']['play_mode'];
          rating: number;
          user_game_id: string;
        }[];
      };
      companion_overview: { Args: Record<PropertyKey, never>; Returns: Json };
      companion_titles: { Args: { p_companion_id: string }; Returns: Json };
      complete_game: {
        Args: {
          p_completed_on?: string;
          p_completion_id: string;
          p_date_precision: Database['public']['Enums']['date_precision'];
          p_duration_seconds?: number;
          p_kind?: Database['public']['Enums']['completion_kind'];
          p_mode?: Database['public']['Enums']['play_mode'];
          p_notes?: string;
          p_platform_id?: string;
          p_rating?: number;
          p_started_on?: string;
          p_started_precision?: Database['public']['Enums']['date_precision'];
          p_user_game_id: string;
          p_visibility?: Database['public']['Enums']['visibility'];
        };
        Returns: {
          client_created_at: string | null;
          completed_on: string | null;
          created_at: string;
          date_precision: Database['public']['Enums']['date_precision'];
          deleted_at: string | null;
          deleted_batch_id: string | null;
          difficulty: string | null;
          duration_seconds: number | null;
          id: string;
          kind: Database['public']['Enums']['completion_kind'];
          mode: Database['public']['Enums']['play_mode'];
          origin: Database['public']['Enums']['data_origin'];
          platform_id: string | null;
          rating: number | null;
          row_version: number;
          server_seq: number;
          started_on: string | null;
          started_precision: Database['public']['Enums']['date_precision'];
          updated_at: string;
          user_game_id: string;
          user_id: string;
          visibility: Database['public']['Enums']['visibility'];
        };
        SetofOptions: {
          from: '*';
          to: 'game_completions';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      complete_onboarding: {
        Args: {
          p_achievements_visibility: Database['public']['Enums']['visibility'];
          p_default_capture_visibility: Database['public']['Enums']['visibility'];
          p_default_completion_visibility: Database['public']['Enums']['visibility'];
          p_default_game_visibility: Database['public']['Enums']['visibility'];
          p_default_moment_visibility: Database['public']['Enums']['visibility'];
          p_display_name: string;
          p_library_visibility: Database['public']['Enums']['visibility'];
          p_profile_visibility: Database['public']['Enums']['visibility'];
          p_stats_visibility: Database['public']['Enums']['visibility'];
          p_timezone: string;
          p_username: string;
        };
        Returns: {
          achievements_visibility: Database['public']['Enums']['visibility'];
          character_look: Json | null;
          currency: string;
          default_capture_visibility: Database['public']['Enums']['visibility'];
          default_completion_visibility: Database['public']['Enums']['visibility'];
          default_game_visibility: Database['public']['Enums']['visibility'];
          default_moment_visibility: Database['public']['Enums']['visibility'];
          import_visibility_prompt_dismissed_at: string | null;
          library_visibility: Database['public']['Enums']['visibility'];
          locale: string;
          onboarding_completed_at: string | null;
          profile_visibility: Database['public']['Enums']['visibility'];
          room_decor_reward_id: string | null;
          row_version: number;
          server_seq: number;
          stats_visibility: Database['public']['Enums']['visibility'];
          timezone: string;
          updated_at: string;
          user_id: string;
          wishlist_visibility: Database['public']['Enums']['visibility'];
        };
        SetofOptions: {
          from: '*';
          to: 'user_settings';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      completion_confirmed_participants: {
        Args: { p_completion_id: string };
        Returns: {
          avatar_path: string;
          display_name: string;
          user_id: string;
          username: string;
        }[];
      };
      consume_catalog_quota: {
        Args: { p_action: string; p_limit: number; p_user_id: string; p_window_seconds: number };
        Returns: boolean;
      };
      convert_wishlist_item: {
        Args: {
          p_item_id: string;
          p_paid_amount?: number;
          p_platform_id?: string;
          p_status?: Database['public']['Enums']['user_game_status'];
          p_user_game_id: string;
        };
        Returns: string;
      };
      create_custom_platform: { Args: { p_id: string; p_name: string }; Returns: string };
      create_manual_game: {
        Args: {
          p_banner_url?: string;
          p_cover_url?: string;
          p_first_release_on?: string;
          p_first_release_precision?: Database['public']['Enums']['date_precision'];
          p_game_id: string;
          p_genre_ids?: string[];
          p_platform_ids?: string[];
          p_primary_genre_id?: string;
          p_title: string;
          p_tracking_hint?: Database['public']['Enums']['tracking_mode'];
        };
        Returns: {
          app_type: string;
          banner_url: string | null;
          cover_url: string | null;
          created_at: string;
          created_by: string | null;
          first_release_on: string | null;
          first_release_precision: Database['public']['Enums']['date_precision'];
          id: string;
          merged_into_game_id: string | null;
          normalized_title: string;
          owner_user_id: string | null;
          summary: string | null;
          title: string;
          tracking_hint: Database['public']['Enums']['tracking_mode'] | null;
          updated_at: string;
        };
        SetofOptions: {
          from: '*';
          to: 'games';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      create_post: {
        Args: { p_body: string; p_capture_id?: string; p_id: string; p_user_game_id?: string };
        Returns: string;
      };
      current_session: { Args: Record<PropertyKey, never>; Returns: Json };
      delete_character_version: { Args: { p_id: string }; Returns: undefined };
      delete_comment: { Args: { p_comment_id: string }; Returns: undefined };
      delete_companion: { Args: { p_companion_id: string }; Returns: undefined };
      delete_post: { Args: { p_id: string }; Returns: undefined };
      disconnect_integration: {
        Args: {
          p_remove_staging?: boolean;
          p_source: Database['public']['Enums']['integration_source'];
        };
        Returns: {
          created_at: string;
          display_name: string | null;
          external_account_id: string;
          id: string;
          last_error_code: string | null;
          last_sync_at: string | null;
          source: Database['public']['Enums']['integration_source'];
          status: Database['public']['Enums']['integration_status'];
          steam_account_created_at: string | null;
          steam_level: number | null;
          sync_on_open: boolean;
          updated_at: string;
          user_id: string;
        };
        SetofOptions: {
          from: '*';
          to: 'integration_accounts';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      dismiss_import_visibility_prompt: { Args: Record<PropertyKey, never>; Returns: undefined };
      equip_reward: {
        Args: { p_reward_id?: string; p_type: Database['public']['Enums']['reward_type'] };
        Returns: undefined;
      };
      export_user_data: { Args: { p_user_id: string }; Returns: Json };
      feed: {
        Args: {
          p_before?: string;
          p_before_id?: string;
          p_limit?: number;
          p_scope?: string;
          p_types?: string[];
        };
        Returns: {
          achievement_count: number;
          achievement_icon: string;
          achievement_name: string;
          achievement_names: string[];
          activity_id: string;
          avatar_path: string;
          banner_url: string;
          body: string;
          comment_count: number;
          completion_kind: Database['public']['Enums']['completion_kind'];
          completion_mode: Database['public']['Enums']['play_mode'];
          cover_url: string;
          display_name: string;
          duration_seconds: number;
          friends_see: boolean;
          game_id: string;
          game_title: string;
          i_reacted: boolean;
          image_caption: string;
          image_path: string;
          last_comment: Json;
          level: number;
          occurred_at: string;
          ordinal: number;
          platform_name: string;
          post_id: string;
          rating: number;
          reaction_count: number;
          tier: Database['public']['Enums']['achievement_tier'];
          type: Database['public']['Enums']['activity_type'];
          user_id: string;
          username: string;
        }[];
      };
      festival_calendar: { Args: Record<PropertyKey, never>; Returns: Json };
      franchise_games: { Args: { p_franchise: string }; Returns: Json };
      franchise_refresh_targets: { Args: { p_limit?: number }; Returns: Json };
      franchises_apply: { Args: { p_items: Json }; Returns: number };
      friends_overview: {
        Args: Record<PropertyKey, never>;
        Returns: {
          banner_url: string;
          cover_url: string;
          game_title: string;
          last_activity_at: string;
          playing_since: string;
          user_id: string;
        }[];
      };
      friends_playing: {
        Args: Record<PropertyKey, never>;
        Returns: {
          avatar_path: string;
          cover_url: string;
          display_name: string;
          game_title: string;
          since: string;
          user_id: string;
          username: string;
        }[];
      };
      game_import_sources: { Args: { p_user_game_id: string }; Returns: Json };
      import_accept: {
        Args: {
          p_account_id: string;
          p_entry_ids?: string[];
          p_status?: Database['public']['Enums']['user_game_status'];
        };
        Returns: Json;
      };
      import_completions: {
        Args: { p_commit?: boolean; p_rows: Json; p_run_id?: string };
        Returns: Json;
      };
      import_high_confidence: { Args: { p_account_id: string; p_limit?: number }; Returns: Json };
      import_igdb_reject: { Args: { p_entry_id: string }; Returns: undefined };
      import_last_run: { Args: Record<PropertyKey, never>; Returns: Json };
      import_link_record: { Args: { p_account_id: string; p_results: Json }; Returns: Json };
      import_manual_games: { Args: { p_limit?: number; p_offset?: number }; Returns: Json };
      import_resolve_entry: {
        Args: { p_action: string; p_entry_id: string; p_game_id?: string };
        Returns: {
          app_type: string | null;
          candidate_game_id: string | null;
          completed_hint: boolean;
          created_at: string;
          external_game_id: string;
          favorite_hint: boolean;
          fetched_at: string;
          id: string;
          igdb_candidate: Json | null;
          igdb_checked_at: string | null;
          imported_user_game_id: string | null;
          integration_account_id: string;
          last_played_at: string | null;
          match_status: string;
          matched_game_id: string | null;
          platform_hint: string | null;
          playtime_2weeks_seconds: number | null;
          playtime_seconds: number;
          raw: NonNullable<Json>;
          ref_id: string | null;
          ref_source: Database['public']['Enums']['external_source'] | null;
          release_year: number | null;
          state: string;
          store: string;
          title: string;
          user_id: string;
        };
        SetofOptions: {
          from: '*';
          to: 'external_library_entries';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      import_resolve_suggestion: {
        Args: { p_accept: boolean; p_suggestion_id: string };
        Returns: {
          candidate_game_id: string | null;
          created_at: string;
          entry_id: string | null;
          id: string;
          integration_account_id: string | null;
          kind: Database['public']['Enums']['suggestion_kind'];
          payload: NonNullable<Json>;
          resolved_at: string | null;
          status: Database['public']['Enums']['suggestion_status'];
          target_user_game_id: string | null;
          user_id: string;
        };
        SetofOptions: {
          from: '*';
          to: 'import_suggestions';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      import_review: {
        Args: { p_account_id: string; p_filter?: string; p_limit?: number; p_offset?: number };
        Returns: Json;
      };
      import_set_recent_playtime: {
        Args: { p_account_id: string; p_items: Json };
        Returns: number;
      };
      import_stage_entries: { Args: { p_account_id: string; p_entries: Json }; Returns: Json };
      import_summary: { Args: { p_account_id: string }; Returns: Json };
      import_undo_last: { Args: Record<PropertyKey, never>; Returns: Json };
      import_visibility_overview: { Args: Record<PropertyKey, never>; Returns: Json };
      integration_app_token: {
        Args: { p_source: Database['public']['Enums']['external_source'] };
        Returns: {
          access_token: string;
          expires_at: string;
        }[];
      };
      integration_health: {
        Args: { p_source: Database['public']['Enums']['external_source'] };
        Returns: {
          last_failure_at: string;
          last_success_at: string;
        }[];
      };
      integration_record_error: {
        Args: { p_account_id: string; p_code: string };
        Returns: undefined;
      };
      integration_set_steam_profile: {
        Args: { p_account_id: string; p_created_at?: string; p_level?: number };
        Returns: undefined;
      };
      integration_upsert_account: {
        Args: {
          p_display_name?: string;
          p_external_account_id: string;
          p_source: Database['public']['Enums']['integration_source'];
        };
        Returns: {
          created_at: string;
          display_name: string | null;
          external_account_id: string;
          id: string;
          last_error_code: string | null;
          last_sync_at: string | null;
          source: Database['public']['Enums']['integration_source'];
          status: Database['public']['Enums']['integration_status'];
          steam_account_created_at: string | null;
          steam_level: number | null;
          sync_on_open: boolean;
          updated_at: string;
          user_id: string;
        };
        SetofOptions: {
          from: '*';
          to: 'integration_accounts';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      is_username_available: { Args: { p_username: string }; Returns: string };
      journey_milestones: { Args: { p_user_id?: string }; Returns: Json };
      lab_reset: { Args: { p_username: string }; Returns: undefined };
      lab_seed: { Args: { p_count: number }; Returns: number };
      lab_set_level: { Args: { p_level: number }; Returns: undefined };
      lab_set_pet_level: { Args: { p_level: number }; Returns: undefined };
      lab_set_today: { Args: { p_today?: string }; Returns: undefined };
      lab_unlock_all: { Args: Record<PropertyKey, never>; Returns: number };
      library_missing_prices: {
        Args: { p_limit?: number; p_offset?: number; p_platform_id?: string };
        Returns: Json;
      };
      link_companion: {
        Args: { p_companion_id: string; p_friend_id?: string };
        Returns: {
          character_look: Json | null;
          client_created_at: string | null;
          color: string | null;
          created_at: string;
          deleted_at: string | null;
          deleted_batch_id: string | null;
          icon: string | null;
          id: string;
          linked_user_id: string | null;
          name: string;
          name_key: string;
          nickname: string | null;
          note: string | null;
          origin: Database['public']['Enums']['data_origin'];
          photo_path: string | null;
          pinned_at: string | null;
          pose: string | null;
          room_level: number | null;
          row_version: number;
          server_seq: number;
          title_key: string | null;
          updated_at: string;
          user_id: string;
        };
        SetofOptions: {
          from: '*';
          to: 'companions';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      list_companions: {
        Args: Record<PropertyKey, never>;
        Returns: {
          character_look: Json;
          color: string;
          completions_count: number;
          first_completed_on: string;
          games_count: number;
          games_last_12m: number;
          icon: string;
          id: string;
          last_completed_on: string;
          linked_display_name: string;
          linked_user_id: string;
          linked_username: string;
          name: string;
          nickname: string;
          note: string;
          photo_path: string;
          pinned: boolean;
          pose: string;
          room_level: number;
          title_key: string;
          together_seconds: number;
          with_duration: number;
        }[];
      };
      list_expired_exports: {
        Args: Record<PropertyKey, never>;
        Returns: {
          path: string;
          request_id: string;
        }[];
      };
      list_expired_trash_objects: {
        Args: Record<PropertyKey, never>;
        Returns: {
          bucket: string;
          path: string;
        }[];
      };
      list_trash: {
        Args: Record<PropertyKey, never>;
        Returns: {
          batch_id: string;
          deleted_at: string;
          entity: string;
          expires_at: string;
          game_title: string;
          item_count: number;
        }[];
      };
      mark_cards_seen: { Args: { p_user_game_ids: string[] }; Returns: undefined };
      mark_feed_seen: { Args: Record<PropertyKey, never>; Returns: undefined };
      merge_companions: {
        Args: { p_from: string; p_into: string };
        Returns: {
          character_look: Json | null;
          client_created_at: string | null;
          color: string | null;
          created_at: string;
          deleted_at: string | null;
          deleted_batch_id: string | null;
          icon: string | null;
          id: string;
          linked_user_id: string | null;
          name: string;
          name_key: string;
          nickname: string | null;
          note: string | null;
          origin: Database['public']['Enums']['data_origin'];
          photo_path: string | null;
          pinned_at: string | null;
          pose: string | null;
          room_level: number | null;
          row_version: number;
          server_seq: number;
          title_key: string | null;
          updated_at: string;
          user_id: string;
        };
        SetofOptions: {
          from: '*';
          to: 'companions';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      merge_game: {
        Args: {
          p_from_game_id: string;
          p_keep_user_game_id?: string;
          p_merge_id: string;
          p_to_game_id: string;
        };
        Returns: {
          discard_batch_id: string | null;
          discarded_user_game_id: string | null;
          from_game_id: string;
          id: string;
          kept_previous_game_id: string | null;
          kept_user_game_id: string | null;
          kind: string;
          merged_at: string;
          reverted_at: string | null;
          to_game_id: string;
          user_id: string;
        };
        SetofOptions: {
          from: '*';
          to: 'game_merges';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      my_achievements: { Args: Record<PropertyKey, never>; Returns: Json };
      my_blocked_users: {
        Args: Record<PropertyKey, never>;
        Returns: {
          avatar_path: string;
          blocked_at: string;
          display_name: string;
          user_id: string;
          username: string;
        }[];
      };
      my_card_state: { Args: Record<PropertyKey, never>; Returns: Json };
      my_feed_preferences: { Args: Record<PropertyKey, never>; Returns: Json };
      my_franchises: { Args: Record<PropertyKey, never>; Returns: Json };
      my_friend_requests: {
        Args: Record<PropertyKey, never>;
        Returns: {
          avatar_path: string;
          direction: string;
          display_name: string;
          friendship_id: string;
          requested_at: string;
          user_id: string;
          username: string;
        }[];
      };
      my_friends: {
        Args: Record<PropertyKey, never>;
        Returns: {
          avatar_path: string;
          display_name: string;
          since: string;
          user_id: string;
          username: string;
        }[];
      };
      my_lab: { Args: Record<PropertyKey, never>; Returns: Json };
      my_library: {
        Args: { p_after_created_at?: string; p_after_id?: string; p_limit?: number };
        Returns: {
          added_on: string;
          banner_url: string;
          completion_count: number;
          completion_rating_avg: number;
          completion_rating_count: number;
          cover_url: string;
          created_at: string;
          favorite: boolean;
          featured_slot: number;
          first_release_on: string;
          first_release_precision: Database['public']['Enums']['date_precision'];
          game_id: string;
          genre_ids: string[];
          hold_reason: Database['public']['Enums']['hold_reason'];
          is_manual: boolean;
          last_activity_at: string;
          last_completed_on: string;
          last_session_on: string;
          masterpiece: boolean;
          platform_ids: string[];
          playtime_seconds: number;
          progress_percent: number;
          rating: number;
          status: Database['public']['Enums']['user_game_status'];
          status_changed_at: string;
          status_note: string;
          title: string;
          tracking_mode: Database['public']['Enums']['tracking_mode'];
          user_game_id: string;
          visibility: Database['public']['Enums']['visibility'];
        }[];
      };
      my_participation_invites: {
        Args: Record<PropertyKey, never>;
        Returns: {
          completed_on: string;
          completion_id: string;
          completion_kind: Database['public']['Enums']['completion_kind'];
          cover_url: string;
          date_precision: Database['public']['Enums']['date_precision'];
          game_id: string;
          game_title: string;
          invite_status: Database['public']['Enums']['participant_status'];
          invited_at: string;
          mode: Database['public']['Enums']['play_mode'];
          owner_avatar_path: string;
          owner_display_name: string;
          owner_id: string;
          owner_username: string;
          participant_id: string;
        }[];
      };
      my_rewards: { Args: Record<PropertyKey, never>; Returns: Json };
      my_wardrobe: { Args: Record<PropertyKey, never>; Returns: Json };
      pause_session: {
        Args: Record<PropertyKey, never>;
        Returns: {
          accumulated_seconds: number;
          created_at: string;
          id: string;
          paused_at: string | null;
          platform_id: string | null;
          resumed_at: string;
          started_at: string;
          state: string;
          user_game_id: string;
          user_id: string;
        };
        SetofOptions: {
          from: '*';
          to: 'active_sessions';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      playtime_breakdown: {
        Args: { p_user_game_ids: string[] };
        Returns: {
          as_of: string;
          auto_excluded: boolean;
          included: boolean;
          source: string;
          total_seconds: number;
          user_game_id: string;
        }[];
      };
      prepare_account_deletion: { Args: { p_user_id: string }; Returns: number };
      prices_apply: { Args: { p_country?: string; p_items: Json }; Returns: number };
      prices_refresh_targets: {
        Args: { p_force?: boolean; p_limit?: number; p_scope?: string };
        Returns: Json;
      };
      profile_preview_data: { Args: { p_as: string }; Returns: Json };
      public_card_showcase: { Args: { p_as?: string; p_user_id: string }; Returns: Json };
      public_profile_state: { Args: { p_as?: string; p_user_id: string }; Returns: Json };
      public_wishlist: {
        Args: { p_user_id: string };
        Returns: {
          cover_url: string;
          first_release_on: string;
          first_release_precision: Database['public']['Enums']['date_precision'];
          id: string;
          title: string;
        }[];
      };
      purge_expired_trash: { Args: Record<PropertyKey, never>; Returns: number };
      react_activity: { Args: { p_activity_id: string; p_on: boolean }; Returns: number };
      record_integration_health: {
        Args: {
          p_code?: string;
          p_ok: boolean;
          p_source: Database['public']['Enums']['external_source'];
        };
        Returns: undefined;
      };
      relationship_with: { Args: { p_user_id: string }; Returns: Json };
      relink_game: {
        Args: { p_relink_id: string; p_to_game_id: string; p_user_game_id: string };
        Returns: {
          discard_batch_id: string | null;
          discarded_user_game_id: string | null;
          from_game_id: string;
          id: string;
          kept_previous_game_id: string | null;
          kept_user_game_id: string | null;
          kind: string;
          merged_at: string;
          reverted_at: string | null;
          to_game_id: string;
          user_id: string;
        };
        SetofOptions: {
          from: '*';
          to: 'game_merges';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      remove_friend: { Args: { p_user_id: string }; Returns: undefined };
      remove_from_collection: {
        Args: { p_collection_id: string; p_user_game_id: string };
        Returns: string;
      };
      rename_custom_platform: { Args: { p_id: string; p_name: string }; Returns: undefined };
      reorder_collection: {
        Args: { p_collection_id: string; p_user_game_ids: string[] };
        Returns: undefined;
      };
      request_friendship: { Args: { p_username: string }; Returns: string };
      reset_franchise: { Args: { p_franchise: string }; Returns: undefined };
      respond_friendship: { Args: { p_accept: boolean; p_friendship_id: string }; Returns: string };
      respond_participation: {
        Args: { p_accept: boolean; p_participant_id: string };
        Returns: Database['public']['Enums']['participant_status'];
      };
      restore_trash: { Args: { p_batch_id: string }; Returns: number };
      resume_session: {
        Args: Record<PropertyKey, never>;
        Returns: {
          accumulated_seconds: number;
          created_at: string;
          id: string;
          paused_at: string | null;
          platform_id: string | null;
          resumed_at: string;
          started_at: string;
          state: string;
          user_game_id: string;
          user_id: string;
        };
        SetofOptions: {
          from: '*';
          to: 'active_sessions';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      revert_merge: {
        Args: { p_merge_id: string };
        Returns: {
          discard_batch_id: string | null;
          discarded_user_game_id: string | null;
          from_game_id: string;
          id: string;
          kept_previous_game_id: string | null;
          kept_user_game_id: string | null;
          kind: string;
          merged_at: string;
          reverted_at: string | null;
          to_game_id: string;
          user_id: string;
        };
        SetofOptions: {
          from: '*';
          to: 'game_merges';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      review_apply: { Args: { p_changes: Json; p_ids: string[] }; Returns: Json };
      review_items: {
        Args: { p_filter?: string; p_limit?: number; p_offset?: number };
        Returns: Json;
      };
      review_undo: { Args: { p_added_participants?: string[]; p_previous: Json }; Returns: number };
      save_character_version: {
        Args: { p_id?: string; p_look: Json; p_name: string };
        Returns: string;
      };
      save_companion: {
        Args: {
          p_color?: string;
          p_icon?: string;
          p_id: string;
          p_name: string;
          p_nickname?: string;
          p_note?: string;
        };
        Returns: {
          character_look: Json | null;
          client_created_at: string | null;
          color: string | null;
          created_at: string;
          deleted_at: string | null;
          deleted_batch_id: string | null;
          icon: string | null;
          id: string;
          linked_user_id: string | null;
          name: string;
          name_key: string;
          nickname: string | null;
          note: string | null;
          origin: Database['public']['Enums']['data_origin'];
          photo_path: string | null;
          pinned_at: string | null;
          pose: string | null;
          room_level: number | null;
          row_version: number;
          server_seq: number;
          title_key: string | null;
          updated_at: string;
          user_id: string;
        };
        SetofOptions: {
          from: '*';
          to: 'companions';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      save_completion: {
        Args: {
          p_completed_on?: string;
          p_completion_id: string;
          p_date_precision: Database['public']['Enums']['date_precision'];
          p_difficulty?: string;
          p_duration_seconds?: number;
          p_friend_ids?: string[];
          p_kind?: Database['public']['Enums']['completion_kind'];
          p_mark_completed?: boolean;
          p_mode?: Database['public']['Enums']['play_mode'];
          p_notes?: string;
          p_participants?: string[];
          p_platform_id?: string;
          p_rating?: number;
          p_user_game_id: string;
          p_visibility?: Database['public']['Enums']['visibility'];
        };
        Returns: {
          client_created_at: string | null;
          completed_on: string | null;
          created_at: string;
          date_precision: Database['public']['Enums']['date_precision'];
          deleted_at: string | null;
          deleted_batch_id: string | null;
          difficulty: string | null;
          duration_seconds: number | null;
          id: string;
          kind: Database['public']['Enums']['completion_kind'];
          mode: Database['public']['Enums']['play_mode'];
          origin: Database['public']['Enums']['data_origin'];
          platform_id: string | null;
          rating: number | null;
          row_version: number;
          server_seq: number;
          started_on: string | null;
          started_precision: Database['public']['Enums']['date_precision'];
          updated_at: string;
          user_game_id: string;
          user_id: string;
          visibility: Database['public']['Enums']['visibility'];
        };
        SetofOptions: {
          from: '*';
          to: 'game_completions';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      save_integration_app_token: {
        Args: {
          p_access_token: string;
          p_expires_at: string;
          p_source: Database['public']['Enums']['external_source'];
        };
        Returns: undefined;
      };
      search_games: {
        Args: { p_limit?: number; p_query: string };
        Returns: {
          cover_url: string;
          first_release_on: string;
          first_release_precision: Database['public']['Enums']['date_precision'];
          id: string;
          is_manual: boolean;
          related: Json;
          score: number;
          title: string;
          tracking_hint: Database['public']['Enums']['tracking_mode'];
          user_game_id: string;
        }[];
      };
      set_card_showcase: { Args: { p_user_game_ids: string[] }; Returns: undefined };
      set_character: { Args: { p_companion_id?: string; p_look?: Json }; Returns: undefined };
      set_companion_display: {
        Args: { p_companion_id: string; p_pose?: string; p_room?: number; p_title?: string };
        Returns: undefined;
      };
      set_companion_photo: { Args: { p_companion_id: string; p_path?: string }; Returns: string };
      set_companion_pinned: {
        Args: { p_companion_id: string; p_pinned: boolean };
        Returns: undefined;
      };
      set_featured: { Args: { p_slot?: number; p_user_game_id: string }; Returns: undefined };
      set_feed_preferences: { Args: { p_types: Json }; Returns: Json };
      set_franchise_game: {
        Args: { p_franchise: string; p_game_id?: string; p_igdb_game_id?: number; p_in: boolean };
        Returns: undefined;
      };
      set_games_visibility: {
        Args: {
          p_user_game_ids: string[];
          p_visibility: Database['public']['Enums']['visibility'];
        };
        Returns: number;
      };
      set_manual_playtime: {
        Args: { p_snapshot_id: string; p_total_seconds: number; p_user_game_id: string };
        Returns: {
          as_of: string;
          as_of_date: string;
          created_at: string;
          id: string;
          integration_account_id: string | null;
          origin: Database['public']['Enums']['data_origin'];
          server_seq: number;
          source: Database['public']['Enums']['playtime_source'];
          total_seconds: number;
          user_game_id: string;
          user_id: string;
        };
        SetofOptions: {
          from: '*';
          to: 'playtime_snapshots';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      set_room_decor: { Args: { p_reward_id?: string }; Returns: undefined };
      set_showcase: { Args: { p_unlock_ids: string[] }; Returns: undefined };
      set_status: {
        Args: {
          p_date_precision?: Database['public']['Enums']['date_precision'];
          p_event_id: string;
          p_hold_reason?: Database['public']['Enums']['hold_reason'];
          p_local_date?: string;
          p_note?: string;
          p_status: Database['public']['Enums']['user_game_status'];
          p_user_game_id: string;
        };
        Returns: {
          added_on: string | null;
          added_precision: Database['public']['Enums']['date_precision'];
          client_created_at: string | null;
          created_at: string;
          deleted_at: string | null;
          deleted_batch_id: string | null;
          excluded_playtime_sources: Database['public']['Enums']['playtime_source'][];
          favorite: boolean;
          featured_slot: number | null;
          forced_playtime_sources: Database['public']['Enums']['playtime_source'][];
          game_id: string;
          hold_reason: Database['public']['Enums']['hold_reason'] | null;
          id: string;
          masterpiece: boolean;
          origin: Database['public']['Enums']['data_origin'];
          primary_platform_id: string | null;
          progress_percent: number | null;
          rating: number | null;
          review: string | null;
          row_version: number;
          server_seq: number;
          status: Database['public']['Enums']['user_game_status'];
          status_changed_at: string;
          status_note: string | null;
          tracking_mode: Database['public']['Enums']['tracking_mode'];
          updated_at: string;
          user_id: string;
          visibility: Database['public']['Enums']['visibility'];
        };
        SetofOptions: {
          from: '*';
          to: 'user_games';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      set_sync_on_open: { Args: { p_account_id: string; p_enabled: boolean }; Returns: undefined };
      social_counters: { Args: Record<PropertyKey, never>; Returns: Json };
      start_session: {
        Args: { p_platform_id?: string; p_session_id: string; p_user_game_id: string };
        Returns: {
          accumulated_seconds: number;
          created_at: string;
          id: string;
          paused_at: string | null;
          platform_id: string | null;
          resumed_at: string;
          started_at: string;
          state: string;
          user_game_id: string;
          user_id: string;
        };
        SetofOptions: {
          from: '*';
          to: 'active_sessions';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      stats_backlog: {
        Args: {
          p_from?: string;
          p_genre_id?: string;
          p_platform_id?: string;
          p_to?: string;
          p_tracking_mode?: Database['public']['Enums']['tracking_mode'];
          p_user_id?: string;
        };
        Returns: Json;
      };
      stats_completion_games: {
        Args: {
          p_from?: string;
          p_genre_id?: string;
          p_group: string;
          p_include_imports?: boolean;
          p_key?: string;
          p_platform_id?: string;
          p_status?: Database['public']['Enums']['user_game_status'];
          p_to?: string;
          p_tracking_mode?: Database['public']['Enums']['tracking_mode'];
          p_user_id?: string;
        };
        Returns: Json;
      };
      stats_completion_years: {
        Args: {
          p_genre_id?: string;
          p_include_imports?: boolean;
          p_platform_id?: string;
          p_status?: Database['public']['Enums']['user_game_status'];
          p_tracking_mode?: Database['public']['Enums']['tracking_mode'];
          p_user_id?: string;
        };
        Returns: Json;
      };
      stats_completions: {
        Args: {
          p_bucket: string;
          p_from?: string;
          p_genre_id?: string;
          p_include_imports?: boolean;
          p_platform_id?: string;
          p_status?: Database['public']['Enums']['user_game_status'];
          p_to?: string;
          p_tracking_mode?: Database['public']['Enums']['tracking_mode'];
          p_user_id?: string;
        };
        Returns: Json;
      };
      stats_completions_platforms: {
        Args: {
          p_detail?: string;
          p_from?: string;
          p_genre_id?: string;
          p_include_imports?: boolean;
          p_platform_id?: string;
          p_status?: Database['public']['Enums']['user_game_status'];
          p_to?: string;
          p_tracking_mode?: Database['public']['Enums']['tracking_mode'];
          p_user_id?: string;
        };
        Returns: Json;
      };
      stats_cost_per_hour: { Args: { p_from?: string; p_to?: string }; Returns: Json };
      stats_distribution: {
        Args: {
          p_dimension: string;
          p_from?: string;
          p_genre_id?: string;
          p_include_imports?: boolean;
          p_measure: string;
          p_platform_id?: string;
          p_primary_genre_only?: boolean;
          p_status?: Database['public']['Enums']['user_game_status'];
          p_to?: string;
          p_tracking_mode?: Database['public']['Enums']['tracking_mode'];
          p_user_id?: string;
        };
        Returns: Json;
      };
      stats_game_totals: {
        Args: {
          p_from?: string;
          p_genre_id?: string;
          p_include_imports?: boolean;
          p_limit?: number;
          p_platform_id?: string;
          p_status?: Database['public']['Enums']['user_game_status'];
          p_to?: string;
          p_tracking_mode?: Database['public']['Enums']['tracking_mode'];
          p_user_id?: string;
        };
        Returns: Json;
      };
      stats_library_value: { Args: { p_limit?: number; p_platform_id?: string }; Returns: Json };
      stats_overview: {
        Args: {
          p_from?: string;
          p_genre_id?: string;
          p_include_imports?: boolean;
          p_platform_id?: string;
          p_status?: Database['public']['Enums']['user_game_status'];
          p_to?: string;
          p_tracking_mode?: Database['public']['Enums']['tracking_mode'];
          p_user_id?: string;
        };
        Returns: Json;
      };
      stats_playtime: {
        Args: {
          p_bucket: string;
          p_from?: string;
          p_genre_id?: string;
          p_include_imports?: boolean;
          p_platform_id?: string;
          p_status?: Database['public']['Enums']['user_game_status'];
          p_to?: string;
          p_tracking_mode?: Database['public']['Enums']['tracking_mode'];
          p_user_id?: string;
        };
        Returns: Json;
      };
      stats_rankings: {
        Args: {
          p_from?: string;
          p_genre_id?: string;
          p_include_imports?: boolean;
          p_kind: string;
          p_limit?: number;
          p_platform_id?: string;
          p_status?: Database['public']['Enums']['user_game_status'];
          p_to?: string;
          p_tracking_mode?: Database['public']['Enums']['tracking_mode'];
          p_user_id?: string;
        };
        Returns: Json;
      };
      stop_session: {
        Args: {
          p_confirm_long?: boolean;
          p_duration_seconds?: number;
          p_note?: string;
          p_session_id: string;
          p_stopped_at?: string;
        };
        Returns: Json;
      };
      switch_session_game: {
        Args: { p_user_game_id: string };
        Returns: {
          accumulated_seconds: number;
          created_at: string;
          id: string;
          paused_at: string | null;
          platform_id: string | null;
          resumed_at: string;
          started_at: string;
          state: string;
          user_game_id: string;
          user_id: string;
        };
        SetofOptions: {
          from: '*';
          to: 'active_sessions';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      sync_pull: {
        Args: { p_cursor?: number; p_limit?: number; p_with_progress?: boolean };
        Returns: Json;
      };
      sync_set_status: {
        Args: {
          p_date_precision?: Database['public']['Enums']['date_precision'];
          p_event_id: string;
          p_expected_status: Database['public']['Enums']['user_game_status'];
          p_hold_reason?: Database['public']['Enums']['hold_reason'];
          p_local_date?: string;
          p_note?: string;
          p_status: Database['public']['Enums']['user_game_status'];
          p_user_game_id: string;
        };
        Returns: Json;
      };
      sync_update_user_game: {
        Args: { p_base: Json; p_base_version: number; p_changes: Json; p_user_game_id: string };
        Returns: Json;
      };
      trash_collection: { Args: { p_collection_id: string }; Returns: string };
      trash_item: {
        Args: {
          p_entity: string;
          p_hold_reason?: Database['public']['Enums']['hold_reason'];
          p_id: string;
          p_new_status?: Database['public']['Enums']['user_game_status'];
        };
        Returns: string;
      };
      trash_wishlist_item: { Args: { p_item_id: string }; Returns: string };
      unblock_user: { Args: { p_user_id: string }; Returns: undefined };
      xp_history: {
        Args: { p_before?: string; p_limit?: number };
        Returns: {
          amount: number;
          created_at: string;
          description: string;
          id: string;
          kind: string;
          label: string;
          rule_key: string;
          source_id: string;
          source_type: string;
          user_game_id: string;
        }[];
      };
      xp_progress: { Args: Record<PropertyKey, never>; Returns: Json };
      year_recap: { Args: { p_user_id?: string; p_year: number }; Returns: Json };
      year_retrospective: { Args: { p_year: number }; Returns: Json };
    };
    Enums: {
      achievement_tier: 'BRONZE' | 'SILVER' | 'GOLD';
      activity_type:
        | 'COMPLETION'
        | 'REPLAY_COMPLETION'
        | 'PLATFORM_ACHIEVEMENT'
        | 'LEVEL_UP'
        | 'GAME_ACHIEVEMENTS_DAILY'
        | 'GAME_STARTED'
        | 'GAME_ADDED'
        | 'MOMENT'
        | 'CAPTURE'
        | 'POST';
      app_role: 'CURATOR' | 'ADMIN' | 'TESTER';
      completion_kind: 'MAIN' | 'MAIN_PLUS_EXTRAS' | 'FULL' | 'CHALLENGE' | 'OTHER';
      data_origin: 'MANUAL' | 'IMPORT' | 'SUGGESTION_ACCEPTED' | 'SYSTEM';
      data_request_status: 'PENDING' | 'PROCESSING' | 'DONE' | 'FAILED';
      data_request_type: 'EXPORT' | 'DELETE_ACCOUNT';
      date_precision: 'DAY' | 'MONTH' | 'YEAR' | 'UNKNOWN';
      external_source: 'IGDB' | 'STEAM' | 'GOG' | 'EPIC' | 'PLAYNITE' | 'OTHER';
      friendship_status: 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'BLOCKED';
      game_relation_type: 'REMAKE_OF' | 'REMASTER_OF' | 'PORT_OF' | 'EDITION_OF' | 'SEQUEL_OF';
      hold_reason: 'WAITING_GROUP' | 'WAITING_CONTENT' | 'TAKING_BREAK' | 'OTHER';
      integration_source: 'STEAM' | 'PLAYNITE' | 'CSV';
      integration_status: 'CONNECTED' | 'ERROR' | 'DISCONNECTED';
      moment_type: 'MOMENT' | 'MILESTONE' | 'FUNNY' | 'OTHER';
      participant_kind: 'USER' | 'GUEST' | 'REMOVED';
      participant_status: 'PENDING' | 'ACCEPTED' | 'DECLINED';
      platform_kind: 'PC_STORE' | 'CONSOLE' | 'MOBILE' | 'OTHER';
      play_mode: 'SOLO' | 'COOP_LOCAL' | 'COOP_ONLINE';
      playtime_source: 'MANUAL' | 'STEAM' | 'GOG' | 'EPIC' | 'PLAYNITE' | 'OTHER';
      reward_type:
        | 'TITLE'
        | 'AVATAR_BORDER'
        | 'BADGE'
        | 'PROFILE_BANNER'
        | 'CHARACTER_SKIN'
        | 'CHARACTER_AURA'
        | 'ROOM_DECOR'
        | 'KEEPSAKE'
        | 'CHARACTER_PET'
        | 'CHARACTER_STAND';
      session_source: 'MANUAL' | 'IMPORT';
      suggestion_kind: 'ADD_GAME' | 'LINK_GAME' | 'MARK_COMPLETED' | 'OTHER';
      suggestion_status: 'PENDING' | 'ACCEPTED' | 'DISMISSED';
      tracking_mode: 'STORY' | 'OPEN_ENDED';
      user_game_status: 'BACKLOG' | 'PLAYING' | 'ON_HOLD' | 'DROPPED' | 'COMPLETED';
      visibility: 'PRIVATE' | 'FRIENDS' | 'PUBLIC';
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema['CompositeTypes'] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      achievement_tier: ['BRONZE', 'SILVER', 'GOLD'],
      activity_type: [
        'COMPLETION',
        'REPLAY_COMPLETION',
        'PLATFORM_ACHIEVEMENT',
        'LEVEL_UP',
        'GAME_ACHIEVEMENTS_DAILY',
        'GAME_STARTED',
        'GAME_ADDED',
        'MOMENT',
        'CAPTURE',
        'POST',
      ],
      app_role: ['CURATOR', 'ADMIN', 'TESTER'],
      completion_kind: ['MAIN', 'MAIN_PLUS_EXTRAS', 'FULL', 'CHALLENGE', 'OTHER'],
      data_origin: ['MANUAL', 'IMPORT', 'SUGGESTION_ACCEPTED', 'SYSTEM'],
      data_request_status: ['PENDING', 'PROCESSING', 'DONE', 'FAILED'],
      data_request_type: ['EXPORT', 'DELETE_ACCOUNT'],
      date_precision: ['DAY', 'MONTH', 'YEAR', 'UNKNOWN'],
      external_source: ['IGDB', 'STEAM', 'GOG', 'EPIC', 'PLAYNITE', 'OTHER'],
      friendship_status: ['PENDING', 'ACCEPTED', 'DECLINED', 'BLOCKED'],
      game_relation_type: ['REMAKE_OF', 'REMASTER_OF', 'PORT_OF', 'EDITION_OF', 'SEQUEL_OF'],
      hold_reason: ['WAITING_GROUP', 'WAITING_CONTENT', 'TAKING_BREAK', 'OTHER'],
      integration_source: ['STEAM', 'PLAYNITE', 'CSV'],
      integration_status: ['CONNECTED', 'ERROR', 'DISCONNECTED'],
      moment_type: ['MOMENT', 'MILESTONE', 'FUNNY', 'OTHER'],
      participant_kind: ['USER', 'GUEST', 'REMOVED'],
      participant_status: ['PENDING', 'ACCEPTED', 'DECLINED'],
      platform_kind: ['PC_STORE', 'CONSOLE', 'MOBILE', 'OTHER'],
      play_mode: ['SOLO', 'COOP_LOCAL', 'COOP_ONLINE'],
      playtime_source: ['MANUAL', 'STEAM', 'GOG', 'EPIC', 'PLAYNITE', 'OTHER'],
      reward_type: [
        'TITLE',
        'AVATAR_BORDER',
        'BADGE',
        'PROFILE_BANNER',
        'CHARACTER_SKIN',
        'CHARACTER_AURA',
        'ROOM_DECOR',
        'KEEPSAKE',
        'CHARACTER_PET',
        'CHARACTER_STAND',
      ],
      session_source: ['MANUAL', 'IMPORT'],
      suggestion_kind: ['ADD_GAME', 'LINK_GAME', 'MARK_COMPLETED', 'OTHER'],
      suggestion_status: ['PENDING', 'ACCEPTED', 'DISMISSED'],
      tracking_mode: ['STORY', 'OPEN_ENDED'],
      user_game_status: ['BACKLOG', 'PLAYING', 'ON_HOLD', 'DROPPED', 'COMPLETED'],
      visibility: ['PRIVATE', 'FRIENDS', 'PUBLIC'],
    },
  },
} as const;
