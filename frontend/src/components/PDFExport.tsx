import { useState, useEffect } from 'react';
import {
  FileDown,
  FileText,
  Check,
  Loader2,
  Settings,
  Image,
  LayoutTemplate,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { configApi } from '@/lib/api';

interface ExportOptions {
  includeHeader: boolean;
  includeToc: boolean;
  includeCaseStudies: boolean;
  pageSize: 'a4' | 'letter' | 'legal';
  orientation: 'portrait' | 'landscape';
}

interface ProposalSection {
  id: string;
  title: string;
  content: string;
  wordCount: number;
}

interface PDFExportProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  proposalTitle: string;
  clientName: string;
  sectionCount: number;
  wordCount: number;
  sections?: ProposalSection[];
}

export function PDFExport({
  open,
  onOpenChange,
  proposalTitle,
  clientName,
  sectionCount,
  wordCount,
  sections = [],
}: PDFExportProps) {
  const [isExporting, setIsExporting] = useState(false);
  const [exportComplete, setExportComplete] = useState(false);
  const [companyName, setCompanyName] = useState('PresalePilot');
  const [options, setOptions] = useState<ExportOptions>({
    includeHeader: true,
    includeToc: true,
    includeCaseStudies: true,
    pageSize: 'a4',
    orientation: 'portrait',
  });

  // Fetch company settings
  useEffect(() => {
    const fetchCompanySettings = async () => {
      try {
        const { data } = await configApi.getOrganization();
        if (data?.company_name) {
          setCompanyName(data.company_name);
        }
      } catch (error) {
        console.error('Failed to fetch company settings', error);
      }
    };
    if (open) {
      fetchCompanySettings();
    }
  }, [open]);

  const handleExport = async () => {
    setIsExporting(true);
    await new Promise((resolve) => setTimeout(resolve, 1000));

    const currentDate = new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

    // Page size dimensions (width x height in mm)
    const pageSizes = {
      a4: { portrait: { width: 210, height: 297 }, landscape: { width: 297, height: 210 } },
      letter: { portrait: { width: 216, height: 279 }, landscape: { width: 279, height: 216 } },
      legal: { portrait: { width: 216, height: 356 }, landscape: { width: 356, height: 216 } },
    };

    const selectedSize = pageSizes[options.pageSize][options.orientation];
    const pageSizeCSS = `${selectedSize.width}mm ${selectedSize.height}mm`;

    // Convert markdown to HTML
    const markdownToHtml = (text: string): string => {
      if (!text) return '<p><em>No content available</em></p>';

      let html = text;

      // Convert **bold** to <strong>
      html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');

      // Convert *italic* (single asterisk not followed by space) to <em>
      html = html.replace(/(?<!\*)\*(?!\s)([^*]+)\*(?!\*)/g, '<em>$1</em>');

      // Split into lines for processing
      const lines = html.split('\n');
      const result: string[] = [];
      let inList = false;

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();

        // Skip empty lines
        if (!line) {
          if (inList) {
            result.push('</ul>');
            inList = false;
          }
          continue;
        }

        // Check for bullet points (starts with * or - followed by space)
        if (line.match(/^[\*\-]\s+/)) {
          if (!inList) {
            result.push('<ul class="bullet-list">');
            inList = true;
          }
          const content = line.replace(/^[\*\-]\s+/, '');
          result.push(`<li>${content}</li>`);
        } else {
          if (inList) {
            result.push('</ul>');
            inList = false;
          }
          // Regular paragraph
          result.push(`<p>${line}</p>`);
        }
      }

      if (inList) {
        result.push('</ul>');
      }

      return result.join('\n');
    };

    // Generate premium HTML template matching user's design
    const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${proposalTitle} - ${companyName}</title>
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap" rel="stylesheet">
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        
        :root {
            --primary: #0f172a;
            --accent: #2563eb;
            --secondary: #64748b;
            --light: #f8fafc;
        }
        
        body {
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
            color: #1e293b;
            line-height: 1.6;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
            background: #e2e8f0;
        }
        
        @media print {
            body { background: white; }
            .page-break { page-break-before: always; }
            .avoid-break { page-break-inside: avoid; }
            @page { 
                margin: 0; 
                size: ${pageSizeCSS}; 
            }
            .page-content { box-shadow: none; margin-bottom: 0; }
        }
        
        .document-wrapper {
            max-width: ${selectedSize.width}mm;
            margin: 0 auto;
        }
        
        .page-content {
            background: white;
            width: 100%;
            min-height: ${selectedSize.height}mm;
            padding: 50px;
            margin-bottom: 20px;
            box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
            position: relative;
            display: flex;
            flex-direction: column;
        }
        
        /* Cover Page */
        .cover-page {
            justify-content: center;
            overflow: hidden;
            background-image: radial-gradient(#e2e8f0 1.5px, transparent 1.5px);
            background-size: 24px 24px;
        }
        
        .cover-bg {
            position: absolute;
            top: 0;
            right: -450px;
            width: 80%;
            height: 100%;
            background: linear-gradient(135deg, var(--accent) 0%, #1e3a8a 100%);
            transform: skewX(-12deg);
            box-shadow: -10px 0 40px rgba(0,0,0,0.15);
            z-index: 0;
        }
        
        .cover-bg::after {
            content: '';
            position: absolute;
            bottom: -50px;
            left: -100px;
            width: 400px;
            height: 400px;
            border-radius: 50%;
            background: rgba(255,255,255,0.05);
            pointer-events: none;
        }
        
        .cover-content {
            position: relative;
            z-index: 10;
            height: 100%;
            display: flex;
            flex-direction: column;
            justify-content: space-between;
            padding: 80px 0;
        }
        
        .proposal-tag {
            color: var(--accent);
            font-weight: 700;
            letter-spacing: 0.15em;
            text-transform: uppercase;
            font-size: 12px;
            margin-bottom: 16px;
        }
        
        .cover-title {
            font-size: 42px;
            font-weight: 700;
            color: var(--primary);
            line-height: 1.1;
            margin-bottom: 24px;
            max-width: 50%; /* Keep text on white background */
        }
        
        .decor-line {
            height: 4px;
            width: 60px;
            background: var(--accent);
            margin-bottom: 24px;
        }
        
        .cover-subtitle {
            font-size: 18px;
            color: var(--secondary);
            font-weight: 300;
            max-width: 480px;
            width: 50%; /* Keep text on white background */
        }
        
        .cover-meta {
            display: flex;
            flex-direction: column; /* Stack items to keep them on the left */
            gap: 24px;
            margin-top: 60px;
        }
        
        .cover-meta-item label {
            font-size: 12px;
            color: var(--secondary);
            text-transform: uppercase;
            font-weight: 600;
            display: block;
            margin-bottom: 4px;
        }
        
        .cover-meta-item h3 {
            font-size: 20px;
            font-weight: 700;
            color: var(--primary);
        }
        
        .cover-footer {
            position: absolute;
            bottom: 40px;
            left: 50px;
            width: 45%;
            /* right: 50px; Removed to prevent overlap with gradient */
            border-top: 1px solid #e2e8f0;
            padding-top: 24px;
            display: flex;
            align-items: center;
            gap: 8px;
            color: var(--accent);
            font-weight: 700;
            font-size: 16px;
        }
        
        .logo-badge {
            background: var(--accent);
            color: white;
            padding: 4px 8px;
            border-radius: 4px;
            font-size: 12px;
        }
        
        /* Content Pages */
        .page-header {
            border-bottom: 1px solid #e2e8f0;
            padding-bottom: 16px;
            margin-bottom: 40px;
            display: flex;
            justify-content: space-between;
            align-items: flex-end;
        }
        
        .page-header h2 {
            font-size: 28px;
            font-weight: 700;
            color: var(--primary);
        }
        
        .page-number {
            color: #94a3b8;
            font-size: 13px;
        }
        
        .section-content {
            flex-grow: 1;
        }
        
        .body-text .bullet-list {
            list-style: disc;
            padding-left: 24px;
            margin: 16px 0;
        }
        
        .body-text .bullet-list li {
            margin-bottom: 12px;
            line-height: 1.6;
        }
        
        .body-text strong {
            color: var(--primary);
            font-weight: 600;
        }
        
        .intro-text {
            font-size: 17px;
            line-height: 1.7;
            color: #475569;
            font-weight: 300;
            margin-bottom: 32px;
        }
        
        .highlight-box {
            background: var(--light);
            padding: 32px;
            border-radius: 12px;
            border: 1px solid #e2e8f0;
            margin-bottom: 32px;
        }
        
        .highlight-box h3 {
            color: var(--accent);
            font-weight: 700;
            text-transform: uppercase;
            font-size: 12px;
            margin-bottom: 16px;
            letter-spacing: 0.05em;
        }
        
        .value-grid {
            display: grid;
            grid-template-columns: repeat(2, 1fr);
            gap: 24px;
        }
        
        .value-item {
            display: flex;
            gap: 16px;
        }
        
        .value-bar {
            width: 4px;
            background: var(--accent);
            border-radius: 2px;
            flex-shrink: 0;
        }
        
        .value-item h4 {
            font-weight: 700;
            color: var(--primary);
            margin-bottom: 4px;
        }
        
        .value-item p {
            font-size: 13px;
            color: #64748b;
        }
        
        .body-text {
            color: #64748b;
            font-size: 14px;
            line-height: 1.7;
        }
        
        .body-text p {
            margin-bottom: 16px;
        }
        
        .body-text strong {
            color: var(--primary);
        }
        
        .page-footer {
            margin-top: auto;
            text-align: center;
            font-size: 11px;
            color: #94a3b8;
            border-top: 1px solid #f1f5f9;
            padding-top: 16px;
        }
        
        /* Cards Grid */
        .cards-grid {
            display: grid;
            grid-template-columns: repeat(3, 1fr);
            gap: 20px;
            margin-bottom: 32px;
        }
        
        .card {
            padding: 24px;
            background: white;
            border: 1px solid #e2e8f0;
            border-radius: 8px;
            box-shadow: 0 1px 3px rgba(0,0,0,0.05);
        }
        
        .card-icon {
            width: 40px;
            height: 40px;
            border-radius: 6px;
            display: flex;
            align-items: center;
            justify-content: center;
            margin-bottom: 16px;
        }
        
        .card-icon.blue { background: #dbeafe; color: #2563eb; }
        .card-icon.purple { background: #e0e7ff; color: #4f46e5; }
        .card-icon.teal { background: #ccfbf1; color: #0d9488; }
        
        .card h3 {
            font-size: 16px;
            font-weight: 700;
            color: var(--primary);
            margin-bottom: 8px;
        }
        
        .card p {
            font-size: 13px;
            color: #64748b;
        }
        
        /* Technical List */
        .tech-list {
            border-top: 1px solid #f1f5f9;
            padding-top: 32px;
            margin-top: 32px;
        }
        
        .tech-list h3 {
            font-size: 18px;
            font-weight: 700;
            color: var(--primary);
            margin-bottom: 16px;
        }
        
        .tech-item {
            display: flex;
            align-items: flex-start;
            gap: 16px;
            margin-bottom: 16px;
        }
        
        .tech-tag {
            background: #e2e8f0;
            color: #475569;
            font-weight: 700;
            padding: 4px 12px;
            font-size: 11px;
            border-radius: 4px;
            text-transform: uppercase;
            flex-shrink: 0;
            margin-top: 2px;
        }
        
        .tech-item p {
            font-size: 13px;
            color: #64748b;
        }
        
        /* Timeline */
        .timeline {
            position: relative;
            margin-left: 12px;
            border-left: 2px solid #e2e8f0;
            padding-left: 32px;
        }
        
        .timeline-item {
            position: relative;
            padding-bottom: 24px;
        }
        
        .timeline-dot {
            position: absolute;
            left: -40px;
            top: 0;
            width: 16px;
            height: 16px;
            border-radius: 50%;
            background: white;
            border: 4px solid #cbd5e1;
        }
        
        .timeline-dot.active {
            background: var(--accent);
            border-color: white;
            box-shadow: 0 0 0 4px rgba(37, 99, 235, 0.2);
        }
        
        .timeline-item h4 {
            font-weight: 700;
            color: var(--primary);
            font-size: 14px;
        }
        
        .timeline-item .duration {
            font-size: 12px;
            font-weight: 600;
            color: var(--accent);
            margin-bottom: 4px;
        }
        
        .timeline-item .duration.gray {
            color: #64748b;
        }
        
        .timeline-item p {
            font-size: 12px;
            color: #64748b;
        }
        
        /* Investment Box */
        .investment-box {
            background: var(--primary);
            color: white;
            border-radius: 12px;
            padding: 32px;
        }
        
        .investment-header {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            margin-bottom: 24px;
        }
        
        .investment-header h3 {
            font-size: 20px;
            font-weight: 700;
        }
        
        .investment-header .subtitle {
            color: #94a3b8;
            font-size: 13px;
            margin-top: 4px;
        }
        
        .investment-amount {
            text-align: right;
        }
        
        .investment-amount label {
            font-size: 11px;
            color: #94a3b8;
            text-transform: uppercase;
            letter-spacing: 0.05em;
        }
        
        .investment-amount .price {
            font-size: 28px;
            font-weight: 700;
        }
        
        .investment-amount .note {
            font-size: 11px;
            color: #94a3b8;
        }
        
        .investment-list {
            display: grid;
            grid-template-columns: repeat(2, 1fr);
            gap: 16px;
            border-top: 1px solid #334155;
            padding-top: 16px;
        }
        
        .investment-list ul {
            list-style: disc;
            padding-left: 20px;
            color: #cbd5e1;
            font-size: 13px;
        }
        
        .investment-list li {
            margin-bottom: 8px;
        }
        
        @media print {
            .page-content { min-height: 100vh; }
        }
    </style>
</head>
<body>
    <div class="document-wrapper">
        ${options.includeHeader ? `<!-- Cover Page -->
        <div class="page-content cover-page">
            <div class="cover-bg"></div>
            <div class="cover-content">
                <div>
                    <div class="proposal-tag">CONFIDENTIAL PROPOSAL</div>
                    <h1 class="cover-title">${proposalTitle.replace(/ for .*/i, '').replace(/Proposal - /i, '')}</h1>
                    <div class="decor-line"></div>
                    <p class="cover-subtitle">
                        A comprehensive strategy to drive innovation, efficiency, and compliance for the future of healthcare.
                    </p>
                </div>
                
                <div class="cover-meta">
                    <div class="cover-meta-item">
                        <label>Prepared For</label>
                        <h3>${clientName}</h3>
                    </div>
                    <div class="cover-meta-item">
                        <label>Date</label>
                        <h3>${currentDate}</h3>
                    </div>
                </div>
            </div>
            
            <div class="cover-footer">
                <span class="logo-badge">${companyName.split(' ').map((w: string) => w[0]).join('').slice(0, 2).toUpperCase()}</span> ${companyName}
            </div>
        </div>` : ''}
        
        ${options.includeToc ? `<!-- Table of Contents -->
        <div class="page-content page-break">
            <header class="page-header">
                <h2>Table of Contents</h2>
            </header>
            
            <div class="section-content">
                <div class="body-text">
                    <ul class="bullet-list">
                        ${sections.map((section, index) => `
                            <li><strong>${index + 1}.  ${section.title}</strong></li>
                        `).join('')}
                    </ul>
                </div>
            </div>
            
            <footer class="page-footer">
                ${companyName} Confidential
            </footer>
        </div>` : ''}
        
        <!-- Content Pages -->
        ${sections.map((section, index) => `
        <div class="page-content page-break">
            <header class="page-header">
                <h2>${section.title}</h2>
                <span class="page-number">${String(index + 1).padStart(2, '0')}</span>
            </header>
            
            <div class="section-content">
                <div class="body-text">
                    ${markdownToHtml(section.content?.replace(/\[Your Company Name\]/gi, companyName).replace(/\[Company Name\]/gi, companyName) || '')}
                </div></div>
            
            <footer class="page-footer">
                ${companyName} Confidential
            </footer>
        </div>
        `).join('')}
        
        ${options.includeCaseStudies && sections.some((s: ProposalSection) => s.content?.toLowerCase().includes('case study') || s.title?.toLowerCase().includes('case study')) ? `<!-- Case Study References -->
        <div class="page-content page-break">
            <header class="page-header">
                <h2>Case Study References</h2>
            </header>
            
            <div class="section-content">
                <div class="body-text">
                    <p><em>Relevant case studies referenced throughout this proposal demonstrate our proven track record in delivering similar solutions.</em></p>
                </div>
            </div>
            
            <footer class="page-footer">
                ${companyName} Confidential
            </footer>
        </div>` : ''}
    </div>
    
    <script>
        window.onload = function() { setTimeout(() => window.print(), 200); };
    </script>
</body>
</html>`;

    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.write(htmlContent);
      printWindow.document.close();
    }

    setIsExporting(false);
    setExportComplete(true);

    setTimeout(() => {
      setExportComplete(false);
      onOpenChange(false);
    }, 1500);
  };

  const handleOptionChange = <K extends keyof ExportOptions>(
    key: K,
    value: ExportOptions[K]
  ) => {
    setOptions((prev) => ({ ...prev, [key]: value }));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileDown className="h-5 w-5 text-primary" />
            Export to PDF
          </DialogTitle>
          <DialogDescription>
            Configure export options for your proposal document.
          </DialogDescription>
        </DialogHeader>

        {exportComplete ? (
          <div className="py-12 text-center">
            <div className="w-16 h-16 rounded-full bg-success/10 flex items-center justify-center mx-auto mb-4">
              <Check className="h-8 w-8 text-success" />
            </div>
            <h3 className="text-lg font-semibold text-foreground mb-2">
              Export Complete!
            </h3>
            <p className="text-sm text-muted-foreground">
              Your PDF has been opened in a new window.
            </p>
          </div>
        ) : (
          <>
            <div className="p-4 rounded-xl border border-border bg-muted/30">
              <div className="flex items-start gap-4">
                <div className="p-3 rounded-xl bg-primary/10">
                  <FileText className="h-6 w-6 text-primary" />
                </div>
                <div className="flex-1">
                  <h3 className="font-semibold text-foreground mb-1">
                    {proposalTitle}
                  </h3>
                  <p className="text-sm text-muted-foreground mb-2">
                    {clientName}
                  </p>
                  <Badge variant="secondary" className="text-xs">
                    {sectionCount} sections
                  </Badge>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <h4 className="text-sm font-medium text-foreground flex items-center gap-2">
                <Settings className="h-4 w-4" />
                Export Options
              </h4>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label htmlFor="includeHeader" className="flex items-center gap-2 cursor-pointer">
                    <Image className="h-4 w-4 text-muted-foreground" />
                    Include Company Header
                  </Label>
                  <Switch
                    id="includeHeader"
                    checked={options.includeHeader}
                    onCheckedChange={(checked) => handleOptionChange('includeHeader', checked)}
                  />
                </div>

                <div className="flex items-center justify-between">
                  <Label htmlFor="includeToc" className="flex items-center gap-2 cursor-pointer">
                    <LayoutTemplate className="h-4 w-4 text-muted-foreground" />
                    Include Table of Contents
                  </Label>
                  <Switch
                    id="includeToc"
                    checked={options.includeToc}
                    onCheckedChange={(checked) => handleOptionChange('includeToc', checked)}
                  />
                </div>

                <div className="flex items-center justify-between">
                  <Label htmlFor="includeCaseStudies" className="flex items-center gap-2 cursor-pointer">
                    <FileText className="h-4 w-4 text-muted-foreground" />
                    Include Case Study References
                  </Label>
                  <Switch
                    id="includeCaseStudies"
                    checked={options.includeCaseStudies}
                    onCheckedChange={(checked) => handleOptionChange('includeCaseStudies', checked)}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 pt-2">
                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground">Page Size</Label>
                  <Select
                    value={options.pageSize}
                    onValueChange={(value) => handleOptionChange('pageSize', value as ExportOptions['pageSize'])}
                  >
                    <SelectTrigger className="h-9">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="a4">A4</SelectItem>
                      <SelectItem value="letter">Letter</SelectItem>
                      <SelectItem value="legal">Legal</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground">Orientation</Label>
                  <Select
                    value={options.orientation}
                    onValueChange={(value) => handleOptionChange('orientation', value as ExportOptions['orientation'])}
                  >
                    <SelectTrigger className="h-9">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="portrait">Portrait</SelectItem>
                      <SelectItem value="landscape">Landscape</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button
                variant="gradient"
                onClick={handleExport}
                disabled={isExporting}
                className="gap-2"
              >
                {isExporting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    <FileDown className="h-4 w-4" />
                    Export PDF
                  </>
                )}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function PDFExportButton({
  onClick,
  className,
}: {
  onClick: () => void;
  className?: string;
}) {
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={onClick}
      className={cn('gap-2', className)}
    >
      <FileDown className="h-4 w-4" />
      Export PDF
    </Button>
  );
}
