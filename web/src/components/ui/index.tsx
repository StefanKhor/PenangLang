import * as React from 'react'
import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { cva, type VariantProps } from 'class-variance-authority'
import * as AccordionPrimitive from '@radix-ui/react-accordion'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import * as ProgressPrimitive from '@radix-ui/react-progress'
import { Slot } from '@radix-ui/react-slot'
import { ChevronDown, X } from 'lucide-react'
export function cn(...inputs: ClassValue[]) { return twMerge(clsx(inputs)) }
export const Card = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(({className,...props},ref)=><div ref={ref} className={cn('rounded-2xl border border-slate-200 bg-white shadow-sm',className)} {...props}/>)
Card.displayName='Card'
const badgeVariants=cva('inline-flex items-center rounded-full px-3 py-1 text-xs font-bold whitespace-nowrap',{variants:{variant:{default:'bg-slate-100 text-slate-600',buyer:'bg-emerald-100 text-emerald-800',seller:'bg-violet-100 text-violet-800',sample:'bg-amber-100 text-amber-900',outline:'border border-slate-200 text-slate-600'}},defaultVariants:{variant:'default'}})
export function Badge({className,variant,...props}:React.HTMLAttributes<HTMLSpanElement>&VariantProps<typeof badgeVariants>){return <span className={cn(badgeVariants({variant}),className)} {...props}/>}
const buttonVariants=cva('inline-flex items-center justify-center gap-2 rounded-xl font-bold transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50 disabled:pointer-events-none',{variants:{variant:{default:'bg-accent text-white hover:bg-[#10555b] shadow-sm',outline:'border border-slate-300 bg-white hover:bg-slate-50 text-ink',ghost:'text-accent hover:bg-slate-100'},size:{default:'px-5 py-3 text-sm',lg:'px-7 py-4 text-lg'}},defaultVariants:{variant:'default',size:'default'}})
export const Button=React.forwardRef<HTMLButtonElement,React.ButtonHTMLAttributes<HTMLButtonElement>&VariantProps<typeof buttonVariants>&{asChild?:boolean}>(({className,variant,size,asChild,...props},ref)=>{const Comp=asChild?Slot:'button';return <Comp ref={ref} className={cn(buttonVariants({variant,size}),className)} {...props}/>})
Button.displayName='Button'
export const Accordion=AccordionPrimitive.Root
export const AccordionItem=AccordionPrimitive.Item
export function AccordionTrigger({children,className,...props}:React.ComponentProps<typeof AccordionPrimitive.Trigger>){return <AccordionPrimitive.Header><AccordionPrimitive.Trigger className={cn('group flex w-full items-center justify-between gap-3 text-left font-bold py-4',className)} {...props}>{children}<ChevronDown className="h-5 w-5 shrink-0 transition-transform group-data-[state=open]:rotate-180"/></AccordionPrimitive.Trigger></AccordionPrimitive.Header>}
export function AccordionContent({className,...props}:React.ComponentProps<typeof AccordionPrimitive.Content>){return <AccordionPrimitive.Content className={cn('overflow-hidden accordion-content',className)} {...props}/>}
export const Dialog=DialogPrimitive.Root
export const DialogTrigger=DialogPrimitive.Trigger
export const DialogTitle=DialogPrimitive.Title
export const DialogDescription=DialogPrimitive.Description
export function DialogContent({children,className,...props}:React.ComponentProps<typeof DialogPrimitive.Content>){return <DialogPrimitive.Portal><DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm"/><DialogPrimitive.Content className={cn('fixed z-50 left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-white border rounded-3xl p-7 w-[min(92vw,540px)] max-h-[90vh] overflow-auto shadow-2xl',className)} {...props}>{children}<DialogPrimitive.Close className="absolute right-4 top-4 rounded-full p-2 hover:bg-slate-100" aria-label="Close details"><X size={20}/></DialogPrimitive.Close></DialogPrimitive.Content></DialogPrimitive.Portal>}
export function Progress({value=0,className,indicatorClassName,...props}:React.ComponentProps<typeof ProgressPrimitive.Root>&{indicatorClassName?:string}){return <ProgressPrimitive.Root className={cn('relative h-2.5 overflow-hidden rounded-full bg-slate-100',className)} value={value} {...props}><ProgressPrimitive.Indicator className={cn('h-full rounded-full bg-accent transition-transform duration-700 ease-out',indicatorClassName)} style={{transform:'translateX(-'+(100-(value??0))+'%)'}}/></ProgressPrimitive.Root>}
