package com.tum.seed;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.tum.issue.Comment;
import com.tum.issue.Issue;
import com.tum.issue.IssueRepository;
import com.tum.issue.IssueType;
import com.tum.issue.Label;
import com.tum.issue.LabelRepository;
import com.tum.issue.Priority;
import com.tum.issue.Status;
import com.tum.project.Project;
import com.tum.project.ProjectMember;
import com.tum.project.ProjectMemberRepository;
import com.tum.project.ProjectRepository;
import com.tum.project.ProjectRole;
import com.tum.project.ProjectIssueTypeRepository;
import com.tum.project.ProjectIssueTypeService;
import com.tum.project.ProjectStatusRepository;
import com.tum.project.ProjectStatusService;
import com.tum.sprint.Sprint;
import com.tum.sprint.SprintRepository;
import com.tum.sprint.SprintState;
import com.tum.user.User;
import com.tum.user.UserRepository;
import com.tum.workspace.MemberRole;
import com.tum.workspace.Workspace;
import com.tum.workspace.WorkspaceMember;
import com.tum.workspace.WorkspaceMemberRepository;
import com.tum.workspace.WorkspaceRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.io.ClassPathResource;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.io.InputStream;
import java.time.Instant;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.Map;

@Component
@ConditionalOnProperty(name = "app.seed-demo", havingValue = "true", matchIfMissing = true)
public class DemoDataSeeder implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(DemoDataSeeder.class);

    private static final Map<String, String> EMAILS = Map.of(
            "m1", "lucia@estudionorte.mx",
            "m2", "mateo@estudionorte.mx",
            "m3", "ana@estudionorte.mx",
            "m4", "iker@estudionorte.mx",
            "m5", "nerea@estudionorte.mx",
            "m6", "diego@estudionorte.mx"
    );

    private final UserRepository userRepository;
    private final WorkspaceRepository workspaceRepository;
    private final WorkspaceMemberRepository memberRepository;
    private final ProjectRepository projectRepository;
    private final ProjectMemberRepository projectMemberRepository;
    private final ProjectStatusRepository projectStatusRepository;
    private final ProjectStatusService projectStatusService;
    private final ProjectIssueTypeRepository issueTypeRepository;
    private final ProjectIssueTypeService issueTypeService;
    private final SprintRepository sprintRepository;
    private final IssueRepository issueRepository;
    private final LabelRepository labelRepository;
    private final PasswordEncoder passwordEncoder;
    private final ObjectMapper objectMapper;
    private final String demoPassword;

    public DemoDataSeeder(
            UserRepository userRepository,
            WorkspaceRepository workspaceRepository,
            WorkspaceMemberRepository memberRepository,
            ProjectRepository projectRepository,
            ProjectMemberRepository projectMemberRepository,
            ProjectStatusRepository projectStatusRepository,
            ProjectStatusService projectStatusService,
            ProjectIssueTypeRepository issueTypeRepository,
            ProjectIssueTypeService issueTypeService,
            SprintRepository sprintRepository,
            IssueRepository issueRepository,
            LabelRepository labelRepository,
            PasswordEncoder passwordEncoder,
            ObjectMapper objectMapper,
            @Value("${app.demo-password:tum2026}") String demoPassword
    ) {
        this.userRepository = userRepository;
        this.workspaceRepository = workspaceRepository;
        this.memberRepository = memberRepository;
        this.projectRepository = projectRepository;
        this.projectMemberRepository = projectMemberRepository;
        this.projectStatusRepository = projectStatusRepository;
        this.projectStatusService = projectStatusService;
        this.issueTypeRepository = issueTypeRepository;
        this.issueTypeService = issueTypeService;
        this.sprintRepository = sprintRepository;
        this.issueRepository = issueRepository;
        this.labelRepository = labelRepository;
        this.passwordEncoder = passwordEncoder;
        this.objectMapper = objectMapper;
        this.demoPassword = demoPassword;
    }

    @Override
    @Transactional
    public void run(String... args) throws Exception {
        if (userRepository.count() > 0) {
            log.info("Datos de demostración ya presentes; no se vuelve a sembrar.");
            return;
        }

        DemoSeedData seed;
        try (InputStream stream = new ClassPathResource("seed/demo.json").getInputStream()) {
            seed = objectMapper.readValue(stream, DemoSeedData.class);
        }

        Workspace workspace = new Workspace();
        workspace.setName("Estudio Norte");
        workspace.setSlug("estudio-norte");
        workspace.setCreatedAt(Instant.now());
        workspaceRepository.save(workspace);

        Map<String, User> users = new LinkedHashMap<>();
        String passwordHash = passwordEncoder.encode(demoPassword);
        for (DemoSeedData.MemberSeed member : seed.members()) {
            User user = new User();
            user.setName(member.name());
            user.setEmail(EMAILS.get(member.id()));
            user.setPasswordHash(passwordHash);
            user.setJobRole(member.role());
            user.setTone(member.tone());
            user.setCreatedAt(Instant.now());
            userRepository.save(user);
            users.put(member.id(), user);

            WorkspaceMember membership = new WorkspaceMember();
            membership.setWorkspace(workspace);
            membership.setUser(user);
            membership.setRole("m1".equals(member.id()) ? MemberRole.owner : MemberRole.member);
            membership.setJoinedAt(Instant.now());
            memberRepository.save(membership);
        }

        Map<String, Project> projects = new HashMap<>();
        for (DemoSeedData.ProjectSeed projectSeed : seed.projects()) {
            Project project = new Project();
            project.setWorkspace(workspace);
            project.setKey(projectSeed.key());
            project.setName(projectSeed.name());
            project.setDescription(projectSeed.description());
            project.setLead(users.get(projectSeed.leadId()));
            project.setIssueCounter(100);
            project.setCreatedAt(Instant.now());
            projectRepository.save(project);
            projectStatusService.createDefaults(project);
            issueTypeService.createDefaults(project);
            projects.put(projectSeed.id(), project);
        }

        for (Project project : projects.values()) {
            for (User user : users.values()) {
                ProjectMember member = new ProjectMember();
                member.setProject(project);
                member.setUser(user);
                member.setRole(project.getLead() != null && project.getLead().getId().equals(user.getId())
                        ? ProjectRole.manager
                        : ProjectRole.member);
                member.setCreatedAt(Instant.now());
                projectMemberRepository.save(member);
            }
        }

        Map<String, Sprint> sprints = new HashMap<>();
        for (DemoSeedData.SprintSeed sprintSeed : seed.sprints()) {
            Sprint sprint = new Sprint();
            sprint.setProject(projects.get(sprintSeed.projectId()));
            sprint.setName(sprintSeed.name());
            sprint.setTheme(sprintSeed.theme());
            sprint.setStartDate(Instant.parse(sprintSeed.start()));
            sprint.setEndDate(Instant.parse(sprintSeed.end()));
            sprint.setState(SprintState.valueOf(sprintSeed.state()));
            sprint.setCommitted(sprintSeed.committed());
            sprint.setClosedAt(sprintSeed.closedAt() == null ? null : Instant.parse(sprintSeed.closedAt()));
            sprintRepository.save(sprint);
            sprints.put(sprintSeed.id(), sprint);
        }

        Map<String, Label> labels = new HashMap<>();
        Map<String, Integer> highestNumber = new HashMap<>();

        for (DemoSeedData.IssueSeed issueSeed : seed.issues()) {
            Project project = projects.get(issueSeed.projectId());
            int number = Integer.parseInt(issueSeed.key().substring(issueSeed.key().lastIndexOf('-') + 1));

            Issue issue = new Issue();
            issue.setProject(project);
            issue.setSprint(issueSeed.sprintId() == null ? null : sprints.get(issueSeed.sprintId()));
            issue.setNumber(number);
            issue.setKey(issueSeed.key());
            issue.setTitle(issueSeed.title());
            issue.setDescription(issueSeed.description() == null ? "" : issueSeed.description());
            issue.setType(IssueType.valueOf(issueSeed.type()));
            issue.setIssueType(issueTypeRepository
                    .findAllByProjectIdOrderByPositionAsc(project.getId()).stream()
                    .filter(type -> type.getBaseType() == issue.getType())
                    .findFirst()
                    .orElse(null));
            issue.setStatus(Status.valueOf(issueSeed.status()));
            Status columnStatus = issue.getStatus() == Status.backlog ? Status.todo : issue.getStatus();
            issue.setColumn(projectStatusRepository
                    .findFirstByProjectIdAndLegacyStatusOrderByPositionAsc(project.getId(), columnStatus)
                    .orElse(null));
            issue.setPriority(Priority.valueOf(issueSeed.priority()));
            issue.setAssignee(issueSeed.assigneeId() == null ? null : users.get(issueSeed.assigneeId()));
            issue.setReporter(users.get(issueSeed.reporterId()));
            issue.setPoints(issueSeed.points());
            issue.setCreatedAt(Instant.parse(issueSeed.createdAt()));
            issue.setUpdatedAt(Instant.parse(issueSeed.updatedAt()));
            issue.setResolvedAt(issueSeed.resolvedAt() == null ? null : Instant.parse(issueSeed.resolvedAt()));

            for (String labelName : issueSeed.labels()) {
                Label label = labels.computeIfAbsent(labelName, key -> {
                    Label created = new Label();
                    created.setWorkspace(workspace);
                    created.setName(key);
                    return labelRepository.save(created);
                });
                issue.getLabels().add(label);
            }

            if (issueSeed.comments() != null) {
                for (DemoSeedData.CommentSeed commentSeed : issueSeed.comments()) {
                    Comment comment = new Comment();
                    comment.setIssue(issue);
                    comment.setAuthor(users.get(commentSeed.authorId()));
                    comment.setBody(commentSeed.body());
                    comment.setCreatedAt(Instant.parse(commentSeed.createdAt()));
                    issue.getComments().add(comment);
                }
            }

            issueRepository.save(issue);
            highestNumber.merge(project.getId().toString(), number, Math::max);
        }

        for (Project project : projects.values()) {
            Integer highest = highestNumber.get(project.getId().toString());
            if (highest != null) {
                project.setIssueCounter(highest);
            }
        }

        log.info("Datos de demostración cargados: {} usuarios, {} proyectos, {} tareas.",
                users.size(), projects.size(), seed.issues().size());
    }
}
