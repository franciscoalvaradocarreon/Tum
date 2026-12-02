package com.tum.issue;

import com.tum.project.Project;
import com.tum.project.ProjectRepository;
import com.tum.project.ProjectStatusRepository;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;

@Service
public class RecurringTaskService {

    private final IssueRepository issueRepository;
    private final ProjectRepository projectRepository;
    private final ProjectStatusRepository statusRepository;

    public RecurringTaskService(
            IssueRepository issueRepository,
            ProjectRepository projectRepository,
            ProjectStatusRepository statusRepository
    ) {
        this.issueRepository = issueRepository;
        this.projectRepository = projectRepository;
        this.statusRepository = statusRepository;
    }

    @Scheduled(cron = "0 0 6 * * *")
    @Transactional
    public void runDue() {
        Instant now = Instant.now();
        for (Issue source : issueRepository.findAllByRecurrenceNotAndRecurrenceNextAtLessThanEqual(Recurrence.none, now)) {
            Project project = source.getProject();
            int number = project.getIssueCounter() + 1;
            project.setIssueCounter(number);
            projectRepository.save(project);

            Issue copy = new Issue();
            copy.setProject(project);
            copy.setNumber(number);
            copy.setKey(project.getKey() + "-" + number);
            copy.setTitle(source.getTitle());
            copy.setDescription(source.getDescription());
            copy.setType(source.getType());
            copy.setPriority(source.getPriority());
            copy.setPoints(source.getPoints());
            copy.setAssignee(source.getAssignee());
            copy.setReporter(source.getReporter());
            copy.setSprint(source.getSprint());
            copy.setEpic(source.getEpic());
            copy.setParent(source.getParent());
            copy.setStatus(Status.todo);
            copy.setColumn(statusRepository.findFirstByProjectIdOrderByPositionAsc(project.getId()).orElse(null));
            copy.setRankPosition(issueRepository.maxRank(project.getId()) + 1024);
            copy.setCreatedAt(now);
            copy.setUpdatedAt(now);
            copy.setRecurrence(Recurrence.none);
            copy.getLabels().addAll(source.getLabels());
            issueRepository.save(copy);

            source.setRecurrenceNextAt(source.getRecurrence().next(now));
            source.setUpdatedAt(now);
            issueRepository.save(source);
        }
    }
}
