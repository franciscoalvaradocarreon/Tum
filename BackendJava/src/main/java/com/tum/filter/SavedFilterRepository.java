package com.tum.filter;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface SavedFilterRepository extends JpaRepository<SavedFilter, UUID> {

    List<SavedFilter> findAllByProjectIdOrderByCreatedAtDesc(UUID projectId);
}
