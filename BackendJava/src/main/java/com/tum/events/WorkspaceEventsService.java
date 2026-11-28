package com.tum.events;

import org.springframework.stereotype.Service;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;

@Service
public class WorkspaceEventsService {

    private final Map<UUID, CopyOnWriteArrayList<SseEmitter>> emitters = new ConcurrentHashMap<>();

    public SseEmitter subscribe(UUID workspaceId) {
        SseEmitter emitter = new SseEmitter(0L);
        CopyOnWriteArrayList<SseEmitter> list = emitters.computeIfAbsent(
                workspaceId,
                ignored -> new CopyOnWriteArrayList<>()
        );
        list.add(emitter);

        Runnable remove = () -> {
            list.remove(emitter);
            if (list.isEmpty()) emitters.remove(workspaceId);
        };
        emitter.onCompletion(remove);
        emitter.onTimeout(remove);
        emitter.onError(ignored -> remove.run());

        try {
            emitter.send(SseEmitter.event().name("connected").data("ok"));
        } catch (IOException error) {
            remove.run();
        }
        return emitter;
    }

    public void publish(UUID workspaceId) {
        List<SseEmitter> list = emitters.get(workspaceId);
        if (list == null) return;

        for (SseEmitter emitter : list) {
            try {
                emitter.send(SseEmitter.event().name("refresh").data("{}"));
            } catch (IOException | IllegalStateException error) {
                list.remove(emitter);
                emitter.complete();
            }
        }
        if (list.isEmpty()) emitters.remove(workspaceId);
    }
}
