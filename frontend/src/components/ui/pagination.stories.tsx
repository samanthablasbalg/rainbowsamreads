import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ComponentProps } from 'react';
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from './pagination';

type PaginationStoryArgs = ComponentProps<typeof Pagination> & {
  currentPage: number;
  totalPages: number;
  visiblePages: number[];
};

const meta = {
  component: Pagination,
  args: {
    currentPage: 2,
    totalPages: 3,
    visiblePages: [1, 2, 3],
  },
  render: ({ currentPage, totalPages, visiblePages, ...args }) => (
    <Pagination {...args}>
      <PaginationContent>
        <PaginationItem>
          <PaginationPrevious href="#" disabled={currentPage === 1} />
        </PaginationItem>
        {visiblePages[0] > 1 && (
          <PaginationItem>
            <PaginationEllipsis />
          </PaginationItem>
        )}
        {visiblePages.map((page) => (
          <PaginationItem key={page}>
            <PaginationLink href="#" isActive={page === currentPage}>
              {page}
            </PaginationLink>
          </PaginationItem>
        ))}
        {visiblePages[visiblePages.length - 1] < totalPages && (
          <PaginationItem>
            <PaginationEllipsis />
          </PaginationItem>
        )}
        <PaginationItem>
          <PaginationNext href="#" disabled={currentPage === totalPages} />
        </PaginationItem>
      </PaginationContent>
    </Pagination>
  ),
} satisfies Meta<PaginationStoryArgs>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const FirstPage: Story = { args: { currentPage: 1 } };

export const LastPage: Story = { args: { currentPage: 3 } };

export const WithEllipses: Story = {
  args: { currentPage: 6, totalPages: 12, visiblePages: [4, 5, 6, 7, 8] },
};

export const Mobile: Story = {
  globals: { viewport: 'pixel8Pro' },
};
