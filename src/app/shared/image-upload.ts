import { Component, ElementRef, EventEmitter, Input, Output, inject, signal, viewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ButtonModule } from 'primeng/button';
import { MessageService } from 'primeng/api';
import { UploadService } from '@/app/core/services/upload.service';

// Reusable image picker with live preview. Two-way bind via [(url)].
// Requires the host page to provide MessageService + render <p-toast/>.
@Component({
    selector: 'app-image-upload',
    standalone: true,
    imports: [CommonModule, ButtonModule],
    template: `
        <div class="flex items-center gap-4">
            <div class="overflow-hidden bg-surface-100 dark:bg-surface-800 border border-surface-200 dark:border-surface-700 flex items-center justify-center shrink-0"
                [style.width.px]="size" [style.height.px]="size"
                [class.rounded-full]="rounded" [class.rounded-xl]="!rounded">
                @if (url) {
                    <img [src]="url" class="w-full h-full object-cover" [alt]="label" />
                } @else {
                    <i class="pi pi-image text-2xl text-muted-color"></i>
                }
            </div>
            <div class="flex flex-col gap-2">
                <span class="text-sm font-medium">{{ label }}</span>
                <div class="flex gap-2">
                    <input #fileInput type="file" accept="image/*" class="hidden" (change)="onSelect($event)" />
                    <p-button [label]="uploading() ? 'Uploading…' : 'Upload'" icon="pi pi-upload"
                        [outlined]="true" size="small" [loading]="uploading()" (onClick)="trigger()" />
                    @if (url) {
                        <p-button icon="pi pi-times" severity="danger" [text]="true" size="small"
                            pTooltip="Remove" (onClick)="remove()" />
                    }
                </div>
                <span class="text-xs text-muted-color">PNG, JPG, SVG — max 5MB</span>
            </div>
        </div>
    `
})
export class ImageUpload {
    @Input() url: string | null = null;
    @Input() label = 'Image';
    @Input() rounded = false;
    @Input() size = 96;
    @Output() urlChange = new EventEmitter<string | null>();

    private readonly fileInput = viewChild.required<ElementRef<HTMLInputElement>>('fileInput');
    private readonly uploadSvc = inject(UploadService);
    private readonly msg = inject(MessageService);

    uploading = signal(false);

    trigger() { this.fileInput().nativeElement.click(); }

    onSelect(event: Event) {
        const input = event.target as HTMLInputElement;
        const file = input.files?.[0];
        if (!file) return;

        this.uploading.set(true);
        this.uploadSvc.upload(file).subscribe({
            next: (res) => {
                this.url = res.url;
                this.urlChange.emit(res.url);
                this.uploading.set(false);
            },
            error: (e) => {
                this.uploading.set(false);
                this.msg.add({ severity: 'error', summary: 'Upload failed', detail: e?.error?.message || 'Could not upload image' });
            }
        });
        input.value = '';
    }

    remove() {
        this.url = null;
        this.urlChange.emit(null);
    }
}
