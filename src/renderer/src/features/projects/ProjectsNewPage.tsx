import { useNavigate } from 'react-router-dom'
import { ProjectList } from './ProjectList'
import { ProjectForm } from './ProjectForm'

export function ProjectsNewPage(): JSX.Element {
  const navigate = useNavigate()
  return (
    <>
      <ProjectList
        onCreateNew={() => undefined}
        onOpenProject={(id) => navigate(`/projects/${id}`)}
      />
      <ProjectForm
        onSaved={(id) => navigate(id ? `/projects/${id}` : '/projects')}
        onCancel={() => navigate('/projects')}
      />
    </>
  )
}
