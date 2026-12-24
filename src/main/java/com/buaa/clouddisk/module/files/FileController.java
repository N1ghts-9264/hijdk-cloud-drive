package com.buaa.clouddisk.module.files;

import com.buaa.clouddisk.common.util.UserContext;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.http.*;
import org.springframework.web.server.ResponseStatusException;
import java.util.*;
import java.nio.charset.StandardCharsets;
import java.io.IOException;

@RestController
@RequestMapping("/api/files")
public class FileController {
    private final JdbcTemplate db;

    public FileController(JdbcTemplate db) { this.db = db; }

    private long owner() { return UserContext.getUser().getUserId(); }

    private static String clean(String name) {
        if (name == null || name.isBlank() || name.length() > 180 || name.contains("/")
                || name.indexOf(92) >= 0 || name.chars().anyMatch(Character::isISOControl)
                || name.trim().matches("[.]+"))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        return name.trim();
    }

    private void check(int rows) {
        if (rows != 1) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
    }

    @GetMapping
    public Map<String,Object> list() {
        long uid = owner();
        var files = db.query("SELECT id, filename, bytes_count, created, starred, trashed FROM drive_file WHERE owner_id=? ORDER BY created DESC",
                (rs,n) -> Map.of("id",rs.getString(1),"name",rs.getString(2),"size",rs.getLong(3),
                        "created",rs.getTimestamp(4).toLocalDateTime().toString(),
                        "starred",rs.getBoolean(5),"trashed",rs.getBoolean(6)),uid);
        return db.queryForObject("SELECT used_size,total_size FROM sys_user WHERE user_id=?",
                (rs,n) -> Map.of("used",rs.getLong(1),"total",rs.getLong(2),"files",files),uid);
    }

    @PostMapping
    @Transactional(rollbackFor=Exception.class)
    public UUID upload(@RequestParam("file") MultipartFile file) throws IOException {
        String name = clean(file.getOriginalFilename());
        long uid = owner(), size = file.getSize();
        if (size == 0) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        int changed = db.update("UPDATE sys_user SET used_size=used_size+? WHERE user_id=? AND used_size+?<=total_size",size,uid,size);
        if (changed == 0) throw new ResponseStatusException(HttpStatus.INSUFFICIENT_STORAGE);
        UUID id = UUID.randomUUID();
        db.update("INSERT INTO drive_file(id,owner_id,filename,bytes_count,payload) VALUES(?,?,?,?,?)",
                id,uid,name,size,file.getBytes());
        return id;
    }

    @GetMapping("/{id}")
    public ResponseEntity<byte[]> download(@PathVariable("id") UUID id) {
        var result = db.query("SELECT filename,payload FROM drive_file WHERE owner_id=? AND id=? AND trashed=false",
                (rs,n) -> ResponseEntity.ok().cacheControl(CacheControl.noStore())
                    .contentType(MediaType.APPLICATION_OCTET_STREAM)
                    .header(HttpHeaders.CONTENT_DISPOSITION,ContentDisposition.attachment()
                            .filename(rs.getString(1),StandardCharsets.UTF_8).build().toString())
                    .body(rs.getBytes(2)),owner(),id);
        check(result.size());
        return result.get(0);
    }

    @PatchMapping("/{id}")
    public void change(@PathVariable("id") UUID id, @RequestBody Map<String,String> edit) {
        long uid = owner();
        String action = edit.getOrDefault("action","");
        switch (action) {
            case "rename":
                check(db.update("UPDATE drive_file SET filename=? WHERE owner_id=? AND id=? AND trashed=false",clean(edit.get("name")),uid,id));
                break;
            case "star":
                check(db.update("UPDATE drive_file SET starred=NOT starred WHERE owner_id=? AND id=? AND trashed=false",uid,id));
                break;
            case "trash": case "restore":
                check(db.update("UPDATE drive_file SET trashed=? WHERE owner_id=? AND id=?",action.equals("trash"),uid,id));
                break;
            default: throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
    }

    @DeleteMapping("/{id}")
    @Transactional
    public void purge(@PathVariable("id") UUID id) {
        long uid = owner();
        var sizes = db.query("SELECT bytes_count FROM drive_file WHERE owner_id=? AND id=? AND trashed=true FOR UPDATE",
                (rs,n) -> rs.getLong(1),uid,id);
        check(sizes.size());
        check(db.update("DELETE FROM drive_file WHERE owner_id=? AND id=? AND trashed=true",uid,id));
        check(db.update("UPDATE sys_user SET used_size=used_size-? WHERE user_id=?",sizes.get(0),uid));
    }
}
