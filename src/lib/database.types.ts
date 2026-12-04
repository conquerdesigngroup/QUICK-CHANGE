
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "activity_log": {
                  Row: {
                    "action": Database["public"]['Enums']["activity_action"],"after": Json | null,"before": Json | null,"entity_id": string | null,"entity_name": string | null,"entity_type": string,"id": number,"metadata": NonNullable<Json>,"occurred_at": string,"user_id": string | null,"user_name": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "action": Database["public"]['Enums']["activity_action"],"after"?: Json | null,"before"?: Json | null,"entity_id"?: string | null,"entity_name"?: string | null,"entity_type": string,"id"?: never,"metadata"?: NonNullable<Json>,"occurred_at"?: string,"user_id"?: string | null,"user_name"?: string | null
                  }
                  Update: {
                    "action"?: Database["public"]['Enums']["activity_action"],"after"?: Json | null,"before"?: Json | null,"entity_id"?: string | null,"entity_name"?: string | null,"entity_type"?: string,"id"?: never,"metadata"?: NonNullable<Json>,"occurred_at"?: string,"user_id"?: string | null,"user_name"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"checkin_events": {
                  Row: {
                    "checkout_item_id": string,"condition_in_id": string | null,"created_at": string,"created_by": string | null,"date_returned": string,"id": string,"notes": string | null,"quantity": number,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "checkout_item_id": string,"condition_in_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"date_returned"?: string,"id"?: string,"notes"?: string | null,"quantity": number,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "checkout_item_id"?: string,"condition_in_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"date_returned"?: string,"id"?: string,"notes"?: string | null,"quantity"?: number,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "checkin_events_checkout_item_id_fkey"
      columns: ["checkout_item_id"]
isOneToOne: false
      referencedRelation: "checkout_item_details"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "checkin_events_checkout_item_id_fkey"
      columns: ["checkout_item_id"]
isOneToOne: false
      referencedRelation: "checkout_items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "checkin_events_condition_in_id_fkey"
      columns: ["condition_in_id"]
isOneToOne: false
      referencedRelation: "list_entries"
      referencedColumns: ["id"]
    }
                  ]
                },"checkout_items": {
                  Row: {
                    "assigned_dancer_id": string | null,"checkout_id": string,"condition_out_id": string | null,"costume_id": string,"created_at": string,"created_by": string | null,"id": string,"notes": string | null,"piece_id": string | null,"quantity": number,"quantity_returned": number,"size_id": string | null,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "assigned_dancer_id"?: string | null,"checkout_id": string,"condition_out_id"?: string | null,"costume_id": string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"notes"?: string | null,"piece_id"?: string | null,"quantity"?: number,"quantity_returned"?: number,"size_id"?: string | null,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "assigned_dancer_id"?: string | null,"checkout_id"?: string,"condition_out_id"?: string | null,"costume_id"?: string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"notes"?: string | null,"piece_id"?: string | null,"quantity"?: number,"quantity_returned"?: number,"size_id"?: string | null,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "checkout_items_assigned_dancer_id_fkey"
      columns: ["assigned_dancer_id"]
isOneToOne: false
      referencedRelation: "dancers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "checkout_items_checkout_id_fkey"
      columns: ["checkout_id"]
isOneToOne: false
      referencedRelation: "checkouts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "checkout_items_condition_out_id_fkey"
      columns: ["condition_out_id"]
isOneToOne: false
      referencedRelation: "list_entries"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "checkout_items_costume_id_fkey"
      columns: ["costume_id"]
isOneToOne: false
      referencedRelation: "costume_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "checkout_items_costume_id_fkey"
      columns: ["costume_id"]
isOneToOne: false
      referencedRelation: "costume_stock"
      referencedColumns: ["costume_id"]
    },{
      foreignKeyName: "checkout_items_costume_id_fkey"
      columns: ["costume_id"]
isOneToOne: false
      referencedRelation: "costumes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "checkout_items_piece_id_fkey"
      columns: ["piece_id"]
isOneToOne: false
      referencedRelation: "costume_pieces"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "checkout_items_size_id_fkey"
      columns: ["size_id"]
isOneToOne: false
      referencedRelation: "list_entries"
      referencedColumns: ["id"]
    }
                  ]
                },"checkouts": {
                  Row: {
                    "class_id": string | null,"created_at": string,"created_by": string | null,"dancer_id": string | null,"date_out": string,"event_name": string | null,"expected_return_date": string | null,"id": string,"notes": string | null,"recipient_type": Database["public"]['Enums']["recipient_type"],"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "class_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"dancer_id"?: string | null,"date_out"?: string,"event_name"?: string | null,"expected_return_date"?: string | null,"id"?: string,"notes"?: string | null,"recipient_type": Database["public"]['Enums']["recipient_type"],"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "class_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"dancer_id"?: string | null,"date_out"?: string,"event_name"?: string | null,"expected_return_date"?: string | null,"id"?: string,"notes"?: string | null,"recipient_type"?: Database["public"]['Enums']["recipient_type"],"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "checkouts_class_id_fkey"
      columns: ["class_id"]
isOneToOne: false
      referencedRelation: "classes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "checkouts_dancer_id_fkey"
      columns: ["dancer_id"]
isOneToOne: false
      referencedRelation: "dancers"
      referencedColumns: ["id"]
    }
                  ]
                },"class_members": {
                  Row: {
                    "class_id": string,"created_at": string,"created_by": string | null,"dancer_id": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "class_id": string,"created_at"?: string,"created_by"?: string | null,"dancer_id": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "class_id"?: string,"created_at"?: string,"created_by"?: string | null,"dancer_id"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "class_members_class_id_fkey"
      columns: ["class_id"]
isOneToOne: false
      referencedRelation: "classes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "class_members_dancer_id_fkey"
      columns: ["dancer_id"]
isOneToOne: false
      referencedRelation: "dancers"
      referencedColumns: ["id"]
    }
                  ]
                },"classes": {
                  Row: {
                    "active": boolean,"created_at": string,"created_by": string | null,"id": string,"name": string,"notes": string | null,"season": string | null,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"created_by"?: string | null,"id"?: string,"name": string,"notes"?: string | null,"season"?: string | null,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"created_by"?: string | null,"id"?: string,"name"?: string,"notes"?: string | null,"season"?: string | null,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"costume_pieces": {
                  Row: {
                    "costume_id": string,"created_at": string,"created_by": string | null,"id": string,"item_id": string,"notes": string | null,"sort_order": number,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "costume_id": string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"item_id": string,"notes"?: string | null,"sort_order"?: number,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "costume_id"?: string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"item_id"?: string,"notes"?: string | null,"sort_order"?: number,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "costume_pieces_costume_id_fkey"
      columns: ["costume_id"]
isOneToOne: false
      referencedRelation: "costume_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "costume_pieces_costume_id_fkey"
      columns: ["costume_id"]
isOneToOne: false
      referencedRelation: "costume_stock"
      referencedColumns: ["costume_id"]
    },{
      foreignKeyName: "costume_pieces_costume_id_fkey"
      columns: ["costume_id"]
isOneToOne: false
      referencedRelation: "costumes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "costume_pieces_item_id_fkey"
      columns: ["item_id"]
isOneToOne: false
      referencedRelation: "list_entries"
      referencedColumns: ["id"]
    }
                  ]
                },"costume_search": {
                  Row: {
                    "costume_id": string,"document": unknown,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "costume_id": string,"document": unknown,"updated_at"?: string
                  }
                  Update: {
                    "costume_id"?: string,"document"?: unknown,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "costume_search_costume_id_fkey"
      columns: ["costume_id"]
isOneToOne: true
      referencedRelation: "costume_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "costume_search_costume_id_fkey"
      columns: ["costume_id"]
isOneToOne: true
      referencedRelation: "costume_stock"
      referencedColumns: ["costume_id"]
    },{
      foreignKeyName: "costume_search_costume_id_fkey"
      columns: ["costume_id"]
isOneToOne: true
      referencedRelation: "costumes"
      referencedColumns: ["id"]
    }
                  ]
                },"costume_tags": {
                  Row: {
                    "costume_id": string,"created_at": string,"created_by": string | null,"tag_id": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "costume_id": string,"created_at"?: string,"created_by"?: string | null,"tag_id": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "costume_id"?: string,"created_at"?: string,"created_by"?: string | null,"tag_id"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "costume_tags_costume_id_fkey"
      columns: ["costume_id"]
isOneToOne: false
      referencedRelation: "costume_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "costume_tags_costume_id_fkey"
      columns: ["costume_id"]
isOneToOne: false
      referencedRelation: "costume_stock"
      referencedColumns: ["costume_id"]
    },{
      foreignKeyName: "costume_tags_costume_id_fkey"
      columns: ["costume_id"]
isOneToOne: false
      referencedRelation: "costumes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "costume_tags_tag_id_fkey"
      columns: ["tag_id"]
isOneToOne: false
      referencedRelation: "list_entries"
      referencedColumns: ["id"]
    }
                  ]
                },"costumes": {
                  Row: {
                    "archived": boolean,"category_id": string | null,"character_id": string | null,"condition_id": string | null,"cost": number | null,"created_at": string,"created_by": string | null,"id": string,"location_id": string | null,"notes": string | null,"show_name": string | null,"show_year": number | null,"style_id": string | null,"template_id": string | null,"title": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "archived"?: boolean,"category_id"?: string | null,"character_id"?: string | null,"condition_id"?: string | null,"cost"?: number | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"location_id"?: string | null,"notes"?: string | null,"show_name"?: string | null,"show_year"?: number | null,"style_id"?: string | null,"template_id"?: string | null,"title": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "archived"?: boolean,"category_id"?: string | null,"character_id"?: string | null,"condition_id"?: string | null,"cost"?: number | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"location_id"?: string | null,"notes"?: string | null,"show_name"?: string | null,"show_year"?: number | null,"style_id"?: string | null,"template_id"?: string | null,"title"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "costumes_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "list_entries"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "costumes_character_id_fkey"
      columns: ["character_id"]
isOneToOne: false
      referencedRelation: "list_entries"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "costumes_condition_id_fkey"
      columns: ["condition_id"]
isOneToOne: false
      referencedRelation: "list_entries"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "costumes_location_id_fkey"
      columns: ["location_id"]
isOneToOne: false
      referencedRelation: "list_entries"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "costumes_style_id_fkey"
      columns: ["style_id"]
isOneToOne: false
      referencedRelation: "list_entries"
      referencedColumns: ["id"]
    }
                  ]
                },"dancers": {
                  Row: {
                    "active": boolean,"contact_email": string | null,"contact_name": string | null,"contact_phone": string | null,"created_at": string,"created_by": string | null,"full_name": string,"id": string,"notes": string | null,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"contact_email"?: string | null,"contact_name"?: string | null,"contact_phone"?: string | null,"created_at"?: string,"created_by"?: string | null,"full_name": string,"id"?: string,"notes"?: string | null,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "active"?: boolean,"contact_email"?: string | null,"contact_name"?: string | null,"contact_phone"?: string | null,"created_at"?: string,"created_by"?: string | null,"full_name"?: string,"id"?: string,"notes"?: string | null,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"list_entries": {
                  Row: {
                    "archived": boolean,"created_at": string,"created_by": string | null,"id": string,"list_type": Database["public"]['Enums']["list_type"],"metadata": NonNullable<Json>,"name": string,"photo_path": string | null,"sort_order": number,"swatch_hex": string | null,"unit": string | null,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "archived"?: boolean,"created_at"?: string,"created_by"?: string | null,"id"?: string,"list_type": Database["public"]['Enums']["list_type"],"metadata"?: NonNullable<Json>,"name": string,"photo_path"?: string | null,"sort_order"?: number,"swatch_hex"?: string | null,"unit"?: string | null,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "archived"?: boolean,"created_at"?: string,"created_by"?: string | null,"id"?: string,"list_type"?: Database["public"]['Enums']["list_type"],"metadata"?: NonNullable<Json>,"name"?: string,"photo_path"?: string | null,"sort_order"?: number,"swatch_hex"?: string | null,"unit"?: string | null,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"photos": {
                  Row: {
                    "caption": string | null,"created_at": string,"created_by": string | null,"height": number | null,"id": string,"is_cover": boolean,"owner_id": string,"owner_type": Database["public"]['Enums']["photo_owner"],"sort_order": number,"storage_path": string,"thumb_path": string | null,"updated_at": string,"updated_by": string | null,"width": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "caption"?: string | null,"created_at"?: string,"created_by"?: string | null,"height"?: number | null,"id"?: string,"is_cover"?: boolean,"owner_id": string,"owner_type": Database["public"]['Enums']["photo_owner"],"sort_order"?: number,"storage_path": string,"thumb_path"?: string | null,"updated_at"?: string,"updated_by"?: string | null,"width"?: number | null
                  }
                  Update: {
                    "caption"?: string | null,"created_at"?: string,"created_by"?: string | null,"height"?: number | null,"id"?: string,"is_cover"?: boolean,"owner_id"?: string,"owner_type"?: Database["public"]['Enums']["photo_owner"],"sort_order"?: number,"storage_path"?: string,"thumb_path"?: string | null,"updated_at"?: string,"updated_by"?: string | null,"width"?: number | null
                  }
                  Relationships: [
                    
                  ]
                },"piece_colors": {
                  Row: {
                    "color_id": string,"created_at": string,"created_by": string | null,"piece_id": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "color_id": string,"created_at"?: string,"created_by"?: string | null,"piece_id": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "color_id"?: string,"created_at"?: string,"created_by"?: string | null,"piece_id"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "piece_colors_color_id_fkey"
      columns: ["color_id"]
isOneToOne: false
      referencedRelation: "list_entries"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "piece_colors_piece_id_fkey"
      columns: ["piece_id"]
isOneToOne: false
      referencedRelation: "costume_pieces"
      referencedColumns: ["id"]
    }
                  ]
                },"piece_materials": {
                  Row: {
                    "created_at": string,"created_by": string | null,"material_id": string,"piece_id": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"material_id": string,"piece_id": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"material_id"?: string,"piece_id"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "piece_materials_material_id_fkey"
      columns: ["material_id"]
isOneToOne: false
      referencedRelation: "list_entries"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "piece_materials_piece_id_fkey"
      columns: ["piece_id"]
isOneToOne: false
      referencedRelation: "costume_pieces"
      referencedColumns: ["id"]
    }
                  ]
                },"piece_size_measurements": {
                  Row: {
                    "created_at": string,"created_by": string | null,"id": string,"piece_size_id": string,"size_field_id": string,"updated_at": string,"updated_by": string | null,"value": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"piece_size_id": string,"size_field_id": string,"updated_at"?: string,"updated_by"?: string | null,"value": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"piece_size_id"?: string,"size_field_id"?: string,"updated_at"?: string,"updated_by"?: string | null,"value"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "piece_size_measurements_piece_size_id_fkey"
      columns: ["piece_size_id"]
isOneToOne: false
      referencedRelation: "piece_size_stock"
      referencedColumns: ["piece_size_id"]
    },{
      foreignKeyName: "piece_size_measurements_piece_size_id_fkey"
      columns: ["piece_size_id"]
isOneToOne: false
      referencedRelation: "piece_sizes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "piece_size_measurements_size_field_id_fkey"
      columns: ["size_field_id"]
isOneToOne: false
      referencedRelation: "list_entries"
      referencedColumns: ["id"]
    }
                  ]
                },"piece_sizes": {
                  Row: {
                    "created_at": string,"created_by": string | null,"id": string,"piece_id": string,"quantity": number,"size_id": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"piece_id": string,"quantity"?: number,"size_id": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"piece_id"?: string,"quantity"?: number,"size_id"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "piece_sizes_piece_id_fkey"
      columns: ["piece_id"]
isOneToOne: false
      referencedRelation: "costume_pieces"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "piece_sizes_size_id_fkey"
      columns: ["size_id"]
isOneToOne: false
      referencedRelation: "list_entries"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "active": boolean,"created_at": string,"created_by": string | null,"email": string,"full_name": string,"id": string,"is_super_admin": boolean,"role": Database["public"]['Enums']["app_role"],"theme": Database["public"]['Enums']["theme_pref"],"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"created_by"?: string | null,"email"?: string,"full_name"?: string,"id": string,"is_super_admin"?: boolean,"role"?: Database["public"]['Enums']["app_role"],"theme"?: Database["public"]['Enums']["theme_pref"],"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"created_by"?: string | null,"email"?: string,"full_name"?: string,"id"?: string,"is_super_admin"?: boolean,"role"?: Database["public"]['Enums']["app_role"],"theme"?: Database["public"]['Enums']["theme_pref"],"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            "checkout_item_details": {
                  Row: {
                    "assigned_dancer_id": string | null,"assigned_dancer_name": string | null,"checkout_id": string,"checkout_notes": string | null,"class_id": string | null,"condition_out_id": string | null,"condition_out_name": string | null,"costume_id": string,"costume_title": string,"cover_thumb_path": string | null,"created_at": string,"dancer_id": string | null,"date_out": string,"event_name": string | null,"expected_return_date": string | null,"id": string,"item_name": string | null,"item_notes": string | null,"last_returned": string | null,"piece_id": string | null,"quantity": number,"quantity_out": number | null,"quantity_returned": number,"recipient_name": string | null,"recipient_type": Database["public"]['Enums']["recipient_type"],"size_id": string | null,"size_name": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "checkout_items_assigned_dancer_id_fkey"
      columns: ["assigned_dancer_id"]
isOneToOne: false
      referencedRelation: "dancers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "checkout_items_checkout_id_fkey"
      columns: ["checkout_id"]
isOneToOne: false
      referencedRelation: "checkouts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "checkout_items_condition_out_id_fkey"
      columns: ["condition_out_id"]
isOneToOne: false
      referencedRelation: "list_entries"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "checkout_items_costume_id_fkey"
      columns: ["costume_id"]
isOneToOne: false
      referencedRelation: "costume_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "checkout_items_costume_id_fkey"
      columns: ["costume_id"]
isOneToOne: false
      referencedRelation: "costume_stock"
      referencedColumns: ["costume_id"]
    },{
      foreignKeyName: "checkout_items_costume_id_fkey"
      columns: ["costume_id"]
isOneToOne: false
      referencedRelation: "costumes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "checkout_items_piece_id_fkey"
      columns: ["piece_id"]
isOneToOne: false
      referencedRelation: "costume_pieces"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "checkout_items_size_id_fkey"
      columns: ["size_id"]
isOneToOne: false
      referencedRelation: "list_entries"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "checkouts_class_id_fkey"
      columns: ["class_id"]
isOneToOne: false
      referencedRelation: "classes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "checkouts_dancer_id_fkey"
      columns: ["dancer_id"]
isOneToOne: false
      referencedRelation: "dancers"
      referencedColumns: ["id"]
    }
                  ]
                },"costume_cards": {
                  Row: {
                    "archived": boolean,"category_id": string | null,"category_name": string | null,"character_id": string | null,"character_name": string | null,"color_ids": (string)[] | null,"condition_id": string | null,"condition_name": string | null,"cost": number | null,"cover_path": string | null,"cover_thumb_path": string | null,"created_at": string,"document": unknown,"id": string,"location_id": string | null,"location_name": string | null,"material_ids": (string)[] | null,"notes": string | null,"out_quantity": number | null,"piece_count": number | null,"show_name": string | null,"show_year": number | null,"size_ids": (string)[] | null,"status": Database["public"]['Enums']["costume_status"] | null,"style_id": string | null,"style_name": string | null,"tag_ids": (string)[] | null,"title": string,"total_quantity": number | null,"updated_at": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "costumes_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "list_entries"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "costumes_character_id_fkey"
      columns: ["character_id"]
isOneToOne: false
      referencedRelation: "list_entries"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "costumes_condition_id_fkey"
      columns: ["condition_id"]
isOneToOne: false
      referencedRelation: "list_entries"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "costumes_location_id_fkey"
      columns: ["location_id"]
isOneToOne: false
      referencedRelation: "list_entries"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "costumes_style_id_fkey"
      columns: ["style_id"]
isOneToOne: false
      referencedRelation: "list_entries"
      referencedColumns: ["id"]
    }
                  ]
                },"costume_shows": {
                  Row: {
                    "show_name": string | null,"show_year": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"costume_stock": {
                  Row: {
                    "costume_id": string,"out_quantity": number | null,"status": Database["public"]['Enums']["costume_status"] | null,"total_quantity": number | null,"whole_costume_out": boolean | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"piece_size_stock": {
                  Row: {
                    "costume_id": string,"item_id": string,"item_name": string,"out_quantity": number | null,"piece_id": string,"piece_order": number,"piece_size_id": string,"quantity": number,"size_id": string,"size_name": string,"size_order": number
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "costume_pieces_costume_id_fkey"
      columns: ["costume_id"]
isOneToOne: false
      referencedRelation: "costume_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "costume_pieces_costume_id_fkey"
      columns: ["costume_id"]
isOneToOne: false
      referencedRelation: "costume_stock"
      referencedColumns: ["costume_id"]
    },{
      foreignKeyName: "costume_pieces_costume_id_fkey"
      columns: ["costume_id"]
isOneToOne: false
      referencedRelation: "costumes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "costume_pieces_item_id_fkey"
      columns: ["item_id"]
isOneToOne: false
      referencedRelation: "list_entries"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "piece_sizes_piece_id_fkey"
      columns: ["piece_id"]
isOneToOne: false
      referencedRelation: "costume_pieces"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "piece_sizes_size_id_fkey"
      columns: ["size_id"]
isOneToOne: false
      referencedRelation: "list_entries"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "activity_entity_name":
{ Args: { "rec": Json,"tbl": string }; Returns: string
                           },
"activity_ignored_keys":
{ Args: Record<PropertyKey, never>; Returns: (string)[]
                           },
"assert_list_type":
{ Args: { "entry_id": string,"expected": Database["public"]['Enums']["list_type"] }; Returns: undefined
                           },
"check_in":
{ Args: { "p": Json }; Returns: number
                           },
"costume_search_document":
{ Args: { "cid": string }; Returns: unknown
                           },
"create_checkout":
{ Args: { "p": Json }; Returns: string
                           },
"duplicate_costume":
{ Args: { "p_id": string }; Returns: string
                           },
"is_active_user":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"jsonb_uuid_array":
{ Args: { "j": Json }; Returns: (string)[]
                           },
"list_entry_usage":
{ Args: { "p_id": string }; Returns: number
                           },
"log_account_event":
{ Args: { "kind": string }; Returns: undefined
                           },
"log_login":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"is_super_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"refresh_costume_search":
{ Args: { "cid": string }; Returns: undefined
                           },
"reorder_list_entries":
{ Args: { "p_ids": (string)[] }; Returns: undefined
                           },
"save_costume":
{ Args: { "p": Json }; Returns: string
                           }
          }
          Enums: {
            "activity_action": "create"|"update"|"delete"|"archive"|"unarchive"|"check_out"|"check_in"|"photo_upload"|"login"|"logout","app_role": "admin"|"team_member","costume_status": "available"|"partially_checked_out"|"checked_out","list_type": "category"|"style"|"tag"|"character"|"item"|"color"|"material"|"size"|"size_field"|"location"|"condition","photo_owner": "costume"|"piece"|"list_entry","recipient_type": "dancer"|"class","theme_pref": "system"|"dark"|"light"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "activity_action": ["create", "update", "delete", "archive", "unarchive", "check_out", "check_in", "photo_upload", "login", "logout"],"app_role": ["admin", "team_member"],"costume_status": ["available", "partially_checked_out", "checked_out"],"list_type": ["category", "style", "tag", "character", "item", "color", "material", "size", "size_field", "location", "condition"],"photo_owner": ["costume", "piece", "list_entry"],"recipient_type": ["dancer", "class"],"theme_pref": ["system", "dark", "light"]
          }
        }
} as const
