import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { FileNode, Project } from '@shared/schema';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { File, Folder, ChevronRight, ChevronDown, Save, RefreshCw } from 'lucide-react';
import { Textarea } from '@/components/ui/textarea';

export default function FileManager() {
  const [selectedProject, setSelectedProject] = useState<string>('');
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [fileContent, setFileContent] = useState<string>('');
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(new Set());

  const { data: projects } = useQuery<Project[]>({
    queryKey: ['/api/projects'],
  });

  const { data: fileTree, isLoading: treeLoading } = useQuery<FileNode>({
    queryKey: ['/api/files', selectedProject],
    enabled: !!selectedProject,
  });

  const { data: content, isLoading: contentLoading } = useQuery<{ content: string }>({
    queryKey: ['/api/files', selectedProject, selectedFile],
    enabled: !!selectedProject && !!selectedFile,
  });

  const toggleFolder = (path: string) => {
    setExpandedFolders((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(path)) {
        newSet.delete(path);
      } else {
        newSet.add(path);
      }
      return newSet;
    });
  };

  const renderTree = (node: FileNode, level = 0) => {
    const isExpanded = expandedFolders.has(node.path);
    const isSelected = selectedFile === node.path;

    if (node.type === 'directory') {
      return (
        <div key={node.path}>
          <div
            className={`
              flex items-center gap-2 px-3 py-2 cursor-pointer hover:bg-primary/10 rounded
              ${isSelected ? 'bg-primary/20' : ''}
            `}
            style={{ paddingLeft: `${level * 1.5 + 0.75}rem` }}
            onClick={() => toggleFolder(node.path)}
            data-testid={`folder-${node.name}`}
          >
            {isExpanded ? (
              <ChevronDown className="w-4 h-4 text-primary" />
            ) : (
              <ChevronRight className="w-4 h-4 text-primary" />
            )}
            <Folder className="w-4 h-4 text-primary" />
            <span className="text-sm font-medium text-foreground">{node.name}</span>
          </div>
          {isExpanded && node.children && (
            <div>
              {node.children.map((child) => renderTree(child, level + 1))}
            </div>
          )}
        </div>
      );
    }

    return (
      <div
        key={node.path}
        className={`
          flex items-center gap-2 px-3 py-2 cursor-pointer hover:bg-primary/10 rounded
          ${isSelected ? 'bg-primary/20' : ''}
        `}
        style={{ paddingLeft: `${level * 1.5 + 0.75}rem` }}
        onClick={() => {
          setSelectedFile(node.path);
          setFileContent(content?.content || '');
        }}
        data-testid={`file-${node.name}`}
      >
        <File className="w-4 h-4 text-primary/70" />
        <span className="text-sm text-foreground">{node.name}</span>
      </div>
    );
  };

  return (
    <div className="flex-1 flex flex-col min-h-screen overflow-y-auto md:overflow-hidden">
      <div className="flex items-center justify-between p-6 border-b border-primary/20">
        <h1 className="text-2xl font-bold bg-gradient-to-r from-primary to-primary/70 bg-clip-text text-transparent">
          File Manager
        </h1>
        <div className="flex items-center gap-4">
          <Select value={selectedProject} onValueChange={setSelectedProject}>
            <SelectTrigger className="w-[250px] bg-input border-primary/30" data-testid="select-project">
              <SelectValue placeholder="Select a project..." />
            </SelectTrigger>
            <SelectContent>
              {projects?.map((project) => (
                <SelectItem key={project.id} value={project.id}>
                  {project.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
        <div className="w-full md:w-64 lg:w-80 bg-card/30 border-b md:border-b-0 md:border-r border-primary/20 overflow-y-auto max-h-48 md:max-h-none">
          <div className="p-3 md:p-4">
            <div className="flex items-center justify-between mb-3 md:mb-4">
              <h3 className="font-semibold text-foreground text-sm md:text-base">Project Files</h3>
              <Button size="sm" variant="ghost" data-testid="button-refresh-tree">
                <RefreshCw className="w-3 h-3 md:w-4 md:h-4" />
              </Button>
            </div>
            {treeLoading ? (
              <div className="space-y-2">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="h-8 bg-primary/5 rounded animate-pulse"></div>
                ))}
              </div>
            ) : fileTree ? (
              renderTree(fileTree)
            ) : (
              <div className="text-center py-8 text-muted-foreground text-sm">
                {selectedProject ? 'No files found' : 'Select a project to view files'}
              </div>
            )}
          </div>
        </div>

        <div className="flex-1 flex flex-col bg-matrix-terminal/20 min-h-0">
          <div className="flex items-center justify-between px-3 md:px-6 py-2 md:py-3 border-b border-primary/20">
            <div className="flex items-center gap-2 md:gap-3 min-w-0 flex-1">
              {selectedFile ? (
                <>
                  <File className="w-3 h-3 md:w-4 md:h-4 text-primary flex-shrink-0" />
                  <span className="font-mono text-xs md:text-sm text-foreground truncate">{selectedFile.split('/').pop()}</span>
                  <span className="text-xs text-muted-foreground font-mono hidden lg:inline truncate">{selectedFile}</span>
                </>
              ) : (
                <span className="text-xs md:text-sm text-muted-foreground">No file selected</span>
              )}
            </div>
            {selectedFile && (
              <Button size="sm" className="bg-primary text-primary-foreground hover:bg-primary/90 flex-shrink-0" data-testid="button-save-file">
                <Save className="w-3 h-3 md:w-4 md:h-4 md:mr-2" />
                <span className="hidden md:inline">Save</span>
              </Button>
            )}
          </div>

          <div className="flex-1 p-3 md:p-6 overflow-y-auto">
            {contentLoading ? (
              <div className="h-full bg-primary/5 rounded animate-pulse"></div>
            ) : selectedFile ? (
              <Textarea
                value={fileContent}
                onChange={(e) => setFileContent(e.target.value)}
                className="w-full h-full font-mono text-xs md:text-sm bg-black/40 border-primary/30 text-primary resize-none focus-visible:border-primary"
                placeholder="Select a file to edit..."
                data-testid="editor-content"
              />
            ) : (
              <div className="h-full flex items-center justify-center">
                <div className="text-center text-muted-foreground">
                  <FileCode className="w-16 h-16 md:w-20 md:h-20 mx-auto mb-4 opacity-20" />
                  <p className="text-sm md:text-base">Select a file to view or edit</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

import { FileCode } from 'lucide-react';
