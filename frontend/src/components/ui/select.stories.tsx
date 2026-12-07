import type { Meta, StoryObj } from '@storybook/react-vite';
import { useId, type ComponentProps } from 'react';
import { Field, FieldError, FieldLabel } from './field';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from './select';

const pageSizes = [
  { label: '10 books', value: '10' },
  { label: '20 books', value: '20' },
  { label: '50 books', value: '50' },
];

type SelectStoryArgs = ComponentProps<typeof Select<string>> & {
  size?: ComponentProps<typeof SelectTrigger>['size'];
  invalid?: boolean;
};

const meta = {
  component: Select,
  render: function Render({ size, invalid, ...args }) {
    const id = useId();
    const errorId = `${id}-error`;

    return (
      <Field data-disabled={args.disabled} data-invalid={invalid}>
        <FieldLabel htmlFor={id}>Books per page</FieldLabel>
        <Select {...args} items={pageSizes}>
          <SelectTrigger
            id={id}
            size={size}
            aria-invalid={invalid}
            aria-describedby={invalid ? errorId : undefined}
          >
            <SelectValue placeholder="Choose a page size" />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {pageSizes.map(({ label, value }) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
        {invalid && <FieldError id={errorId}>Choose how many books to show.</FieldError>}
      </Field>
    );
  },
} satisfies Meta<SelectStoryArgs>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Selected: Story = { args: { defaultValue: '20' } };

export const Open: Story = { args: { ...Selected.args, defaultOpen: true, modal: false } };

export const Small: Story = { args: { ...Selected.args, size: 'sm' } };

export const Disabled: Story = { args: { ...Selected.args, disabled: true } };

export const Invalid: Story = { args: { invalid: true, required: true } };
