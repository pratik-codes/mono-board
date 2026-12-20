import React from 'react';
import type {
  BoardCardContent,
  Card,
  ColumnContent,
  CommentContent,
  DividerContent,
  DrawingContent,
  EmbedContent,
  FileContent,
  HeadingContent,
  StyleCardContent,
  ImageContent,
  LinkContent,
  LocationContent,
  NoteContent,
  SwatchContent,
  TableContent,
  TodoContent,
} from '../../types/domain';
import { NoteCard } from './NoteCard';
import { LinkCard } from './LinkCard';
import { TodoCard } from './TodoCard';
import { BoardTileCard } from './BoardTileCard';
import { ColumnCard } from './ColumnCard';
import { CommentCard } from './CommentCard';
import { TableCard } from './TableCard';
import { ImageCard } from './ImageCard';
import { FileCard } from './FileCard';
import { EmbedCard } from './EmbedCard';
import { DrawingCard } from './DrawingCard';
import { DividerCard, LocationCard, SwatchCard } from './ExtrasCards';
import { HeadingCard } from './HeadingCard';
import { StyleCard } from './StyleCard';

interface CardRendererProps {
  card: Card;
  isEditing: boolean;
  isDropTarget?: boolean;
  inColumn?: boolean;
}

export const CardRenderer: React.FC<CardRendererProps> = ({
  card,
  isEditing,
  isDropTarget = false,
  inColumn = false,
}) => {
  switch (card.type) {
    case 'note':
      return <NoteCard card={card as Card<NoteContent>} isEditing={isEditing} inColumn={inColumn} />;
    case 'link':
      return <LinkCard card={card as Card<LinkContent>} isEditing={isEditing} inColumn={inColumn} />;
    case 'todo':
      return <TodoCard card={card as Card<TodoContent>} isEditing={isEditing} inColumn={inColumn} />;
    case 'board':
      return <BoardTileCard card={card as Card<BoardCardContent>} isEditing={isEditing} isDropTarget={isDropTarget} />;
    case 'column':
      return <ColumnCard card={card as Card<ColumnContent>} isEditing={isEditing} isDropTarget={isDropTarget} />;
    case 'comment':
      return <CommentCard card={card as Card<CommentContent>} isEditing={isEditing} inColumn={inColumn} />;
    case 'table':
      return <TableCard card={card as Card<TableContent>} isEditing={isEditing} inColumn={inColumn} />;
    case 'image':
      return <ImageCard card={card as Card<ImageContent>} isEditing={isEditing} inColumn={inColumn} />;
    case 'file':
      return <FileCard card={card as Card<FileContent>} inColumn={inColumn} />;
    case 'embed':
      return <EmbedCard card={card as Card<EmbedContent>} inColumn={inColumn} />;
    case 'drawing':
      return <DrawingCard card={card as Card<DrawingContent>} />;
    case 'swatch':
      return <SwatchCard card={card as Card<SwatchContent>} isEditing={isEditing} inColumn={inColumn} />;
    case 'divider':
      return <DividerCard card={card as Card<DividerContent>} isEditing={isEditing} />;
    case 'heading':
      return <HeadingCard card={card as Card<HeadingContent>} isEditing={isEditing} />;
    case 'card':
      return <StyleCard card={card as Card<StyleCardContent>} isEditing={isEditing} inColumn={inColumn} />;
    case 'location':
      return <LocationCard card={card as Card<LocationContent>} isEditing={isEditing} inColumn={inColumn} />;
    default:
      return null;
  }
};
