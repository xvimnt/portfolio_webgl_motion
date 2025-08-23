"use client";

import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Github, ExternalLink } from "lucide-react";

export type Project = {
  title: string;
  description: string;
  tags: string[];
  href?: string;
  repo?: string;
};

export default function ProjectCard({ project }: { project: Project }) {
  return (
    <Card className="group h-full transition-colors">
      <CardHeader>
        <CardTitle className="text-lg">{project.title}</CardTitle>
        <CardDescription>{project.description}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex flex-wrap gap-2">
          {project.tags.map((t) => (
            <Badge key={t} variant="secondary">{t}</Badge>
          ))}
        </div>
      </CardContent>
      {(project.href || project.repo) && (
        <CardFooter className="flex gap-3">
          {project.href && (
            <a
              href={project.href}
              target="_blank"
              rel="noreferrer noopener"
              className="inline-flex items-center gap-1 text-sm text-foreground/80 hover:text-foreground"
            >
              <ExternalLink size={16} /> Live
            </a>
          )}
          {project.repo && (
            <a
              href={project.repo}
              target="_blank"
              rel="noreferrer noopener"
              className="inline-flex items-center gap-1 text-sm text-foreground/80 hover:text-foreground"
            >
              <Github size={16} /> Code
            </a>
          )}
        </CardFooter>
      )}
    </Card>
  );
}
